import { state, getHomeSpace, personName } from './state.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

export const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
export const round2 = n => Math.round(n * 100) / 100;

export const formatMoney = (amount, currency = 'ILS') =>
  new Intl.NumberFormat('he-IL', {
    style: 'currency',
    currency: currency || 'ILS',
    maximumFractionDigits: 2
  }).format(amount || 0);

export const todayISO = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

export const dayDiff = (a, b) =>
  Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 86400000);

export const addDays = (iso, days) => {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

export const addMonths = (iso, months) => {
  const d = new Date(iso + 'T12:00:00');
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
};

export const formatShortDate = iso =>
  iso ? new Date(iso + 'T12:00:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'short' }) : '';

/**
 * חישוב מאזן נטו עבור תומר מתוך רשימת הוצאות פתוחות (period_id === null).
 * ערך חיובי = מיטב חייב לתומר; ערך שלילי = תומר חייב למיטב.
 * הוצאות מסוג 'both' (מקוזז) ו-'credit' (שובר/קרדיט) אינן משנות את המאזן.
 */
export function calcNetTomer(openExpenses) {
  let net = 0;
  for (const e of openExpenses) {
    const ils = num(e.amount_ils);
    const tomerShare = (num(e.split_tomer_pct) / 100) * ils;
    if (e.paid_by === 'tomer') {
      net += ils - tomerShare;
    } else if (e.paid_by === 'meitav') {
      net -= tomerShare;
    }
  }
  return round2(net);
}

export function getDebtSummary(netTomer) {
  if (netTomer < -0.5) return { debtor: 'tomer', creditor: 'meitav', amount: Math.abs(netTomer) };
  if (netTomer > 0.5) return { debtor: 'meitav', creditor: 'tomer', amount: netTomer };
  return null;
}

/**
 * ריכוז כל התזכורות החכמות לפעמון ולהצגה בסקירה.
 */
export function buildReminders() {
  const today = todayISO();
  const out = [];
  const home = getHomeSpace();

  state.tasksAndBills.filter(item => !item.is_done).forEach(item => {
    if (item.item_type === 'task' && item.due_date) {
      if (item.due_date < today) out.push({ tone: 'warn', text: `משימה באיחור: ${item.title} (${personName(item.assigned_to)})`, tab: 'tasks' });
      else if (item.due_date === today) out.push({ tone: 'today', text: `משימה להיום: ${item.title} (${personName(item.assigned_to)})`, tab: 'tasks' });
    }
    if (item.item_type === 'bill' && item.due_date) {
      const diff = dayDiff(item.due_date, today);
      if (diff < 0) out.push({ tone: 'warn', text: `חשבון באיחור: ${item.title} · ${formatMoney(item.estimated_amount_ils)}`, tab: 'tasks' });
      else if (diff <= 4) out.push({ tone: 'today', text: `חשבון לתשלום בקרוב: ${item.title} (${formatShortDate(item.due_date)})`, tab: 'tasks' });
    }
  });

  if (home) {
    const homeOpen = state.expenses.filter(e => e.space_id === home.id && !e.period_id);
    const pendingFx = homeOpen.filter(e => e.fx_pending).length;
    if (pendingFx > 0) {
      out.push({ tone: 'info', text: `${pendingFx} הוצאות במט״ח ממתינות להמרה לש״ח`, tab: 'money' });
    }
    const debt = getDebtSummary(calcNetTomer(homeOpen));
    if (debt) {
      out.push({ tone: 'info', text: `${personName(debt.debtor)} חייב ${formatMoney(debt.amount)} ל${personName(debt.creditor)}`, tab: 'money' });
    }
  }

  return out;
}

/**
 * ייצוא הוצאות מרחב לקובץ CSV עם קידוד UTF-8 BOM לתמיכה מלאה בעברית ב-Excel.
 */
export function exportSpaceExpensesCSV(spaceName, expenses) {
  const headers = ['תאריך', 'תיאור', 'קטגוריה', 'שולם על ידי', 'סכום מקורי', 'מטבע', 'סכום בש״ח', 'חלק תומר (%)', 'חלק מיטב (%)', 'סטטוס'];
  const rows = expenses.map(e => [
    e.expense_date,
    `"${String(e.title || '').replace(/"/g, '""')}"`,
    e.category,
    e.paid_by === 'both' ? 'שנינו (מקוזז)' : personName(e.paid_by),
    e.amount_original,
    e.currency,
    e.amount_ils,
    e.paid_by === 'credit' ? '-' : e.split_tomer_pct,
    e.paid_by === 'credit' ? '-' : round2(100 - num(e.split_tomer_pct)),
    e.period_id
      ? 'נסגר בהיסטוריה'
      : e.paid_by === 'credit'
        ? 'שובר/קרדיט (ללא התחשבנות)'
        : e.paid_by === 'both'
          ? 'מקוזז מראש (ללא השפעה על המאזן)'
          : 'פתוח במאזן'
  ]);

  const csv = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${spaceName}_${todayISO()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/**
 * דחיסת תמונת פולארויד לפני העלאה לענן (מקסימום 360px).
 */
export function compressImageFile(file) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 360 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(blob => resolve(blob), 'image/jpeg', 0.85);
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
