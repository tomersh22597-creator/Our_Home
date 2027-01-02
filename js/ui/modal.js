import { CURRENCIES, SHOP_DEPARTMENTS, DEFAULT_TRIP_CATEGORIES, CATEGORY_EMOJI_CHOICES } from '../config.js';
import { USER_COLOR_PALETTE, state, getActiveSpace, personName, getSpaceCategories, getCategoryIcon, getMyExpenseShare } from '../state.js';
import { esc, num, round2, formatMoney, formatShortDate, todayISO, buildReminders } from '../utils.js';
import * as api from '../api.js';

const CATEGORY_KEYWORDS = [
  // קטגוריות בית
  { cat: 'סופר', words: ['סופר', 'שופרסל', 'רמי לוי', 'ויקטורי', 'יוחננוף', 'מכולת', 'ירקות', 'פירות', 'חצי חינם', 'קרפור', 'am:pm', 'אושר עד', 'קניות'] },
  { cat: 'אוכל בחוץ', words: ['וולט', 'wolt', 'מסעדה', 'קפה', 'ארומה', 'פיצה', 'סושי', 'המבורגר', 'פלאפל', 'שווארמה', 'אוכל', 'ארוחת', 'מאפיה', 'גלידה', 'תן ביס', 'בורגר'] },
  { cat: 'חשבונות', words: ['חשמל', 'מים', 'ארנונה', 'גז', 'ועד', 'אינטרנט', 'סלולר', 'כבלים', 'ביטוח', 'נטפליקס', 'ספוטיפיי', 'חשבון'] },
  { cat: 'שכירות', words: ['שכירות', 'שכר דירה', 'שכ״ד', 'שכ"ד', 'משכנתא'] },
  { cat: 'לבית', words: ['איקאה', 'ikea', 'ניקיון', 'לבית', 'מצעים', 'ריהוט', 'הום סנטר', 'אייס', 'טמבור', 'מנקה'] },
  { cat: 'בילויים', words: ['סרט', 'קולנוע', 'בר', 'פאב', 'הופעה', 'בילוי', 'כרטיס', 'טיול יום', 'באולינג', 'ספא', 'תיאטרון'] },
  { cat: 'נסיעות', words: ['דלק', 'חניה', 'פנגו', 'סלופארק', 'מונית', 'גט', 'gett', 'רכבת', 'אוטובוס', 'רב קו', 'טיסה', 'מלון', 'אובר', 'uber', 'כביש 6'] },
  // קטגוריות טיולים
  { cat: 'טיסות', words: ['טיסה', 'טיסות', 'אל על', 'וויז', 'wizz', 'כבודה', 'מזוודה', 'מושב', 'flight', 'שדה תעופה'] },
  { cat: 'לינה', words: ['מלון', 'ריזורט', 'הוסטל', 'לינה', 'airbnb', 'בוקינג', 'booking', 'חדר', 'וילה', 'צימר', 'hotel'] },
  { cat: 'אוכל ושתייה', words: ['מסעדה', 'קפה', 'בר', 'פאב', 'ארוחת', 'אוכל', 'שתייה', 'בירה', 'קוקטייל', 'גלידה', 'מאפיה', 'שוק אוכל', '7-eleven', 'סבן אילבן', 'שייק'] },
  { cat: 'תחבורה', words: ['מונית', 'אובר', 'uber', 'גראב', 'grab', 'בולט', 'bolt', 'רכבת', 'מעבורת', 'אוטובוס', 'טוקטוק', 'דלק', 'חניה', 'השכרת רכב', 'הסעה', 'שאטל'] },
  { cat: 'אטרקציות', words: ['אטרקציה', 'סיור', 'מוזיאון', 'כרטיס', 'שייט', 'שנורקל', 'צלילה', 'ספא', 'מסאז', 'הופעה', 'מחזמר', 'פארק', 'כניסה'] },
  { cat: 'שופינג', words: ['שופינג', 'קניות', 'מזכרת', 'מזכרות', 'בגדים', 'נעליים', 'שוק', 'קניון', 'מתנה'] },
  { cat: 'ביטוח ולוגיסטיקה', words: ['ביטוח', 'esim', 'סים', 'ויזה', 'כביסה', 'שמירת חפצים', 'פארם', 'תרופות', 'מתאם'] }
];

const modalEl = () => document.getElementById('modal');
const titleEl = () => document.getElementById('modal-title');
const bodyEl = () => document.getElementById('modal-body');

function detectCategoryFromTitle(text, spaceCategories = []) {
  const lower = (text || '').trim().toLowerCase();
  if (lower.length < 2) return null;

  const availableNames = spaceCategories.map(c => c.name);

  // 1. התאמה ישירה לשם קטגוריה שהמשתמש הגדיר במרחב (למשל "פארם", "קפה", "מתנות")
  const byLongest = [...availableNames]
    .filter(n => n !== 'אחר' && n.length >= 2)
    .sort((a, b) => b.length - a.length);
  for (const name of byLongest) {
    if (lower.includes(name.toLowerCase())) return name;
  }

  // 2. התאמה לפי מילות מפתח רק לקטגוריות שבאמת קיימות במרחב הפעיל
  for (const rule of CATEGORY_KEYWORDS) {
    if (availableNames.includes(rule.cat) && rule.words.some(w => lower.includes(w))) {
      return rule.cat;
    }
  }
  return null;
}

function formatDateChip(isoDate) {
  if (!isoDate) return 'תאריך';
  const today = todayISO();
  if (isoDate === today) return 'היום';
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const yesterday = d.toISOString().slice(0, 10);
  if (isoDate === yesterday) return 'אתמול';
  const [y, m, day] = isoDate.split('-');
  return y === today.slice(0, 4) ? `${day}/${m}` : `${day}/${m}/${y.slice(2)}`;
}

function renderAvatarCircle(role, extraClass = '') {
  const url = state.avatars?.[role];
  const initial = role === 'tomer' ? 'ת' : 'מ';
  return `<span class="sw-avatar ${extraClass} role-${role}" style="${url ? `background-image:url('${url}')` : ''}">${url ? '' : initial}</span>`;
}

function isTextInputEl(el) {
  if (!el) return false;
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName === 'INPUT') {
    return !['range', 'checkbox', 'radio', 'button', 'submit', 'date'].includes(el.type);
  }
  return false;
}

let lockedScrollY = 0;

function lockBodyScroll() {
  if (document.body.classList.contains('modal-open')) return;
  lockedScrollY = window.scrollY || window.pageYOffset || 0;
  document.documentElement.classList.add('modal-open');
  document.body.classList.add('modal-open');
  document.body.style.top = `-${lockedScrollY}px`;
}

function unlockBodyScroll() {
  if (!document.body.classList.contains('modal-open')) return;
  document.documentElement.classList.remove('modal-open');
  document.body.classList.remove('modal-open');
  document.body.style.top = '';
  window.scrollTo(0, lockedScrollY);
}

let backdropBound = false;

function ensureBackdropClose() {
  const el = modalEl();
  if (!el || backdropBound) return;
  backdropBound = true;
  el.addEventListener('click', e => {
    if (e.target === el) closeModal();
  });
}

let activeEditTarget = null;

function getEditFingerprint(table, item) {
  if (!item) return '';
  if (table === 'expenses') {
    return JSON.stringify([
      item.title ?? '',
      item.category ?? '',
      item.paid_by ?? '',
      num(item.amount_original),
      item.currency ?? 'ILS',
      item.fx_rate ?? null,
      num(item.amount_ils),
      Boolean(item.fx_pending),
      round2(num(item.split_tomer_pct)),
      item.expense_date ?? '',
      item.period_id ?? null
    ]);
  }
  if (table === 'tasks_and_bills') {
    return JSON.stringify([
      item.item_type ?? 'task',
      item.title ?? '',
      item.assigned_to ?? '',
      item.due_date ?? null,
      item.recurrence ?? 'none',
      item.estimated_amount_ils ?? null,
      Boolean(item.is_done)
    ]);
  }
  return '';
}

function renderConflictBanner(mode, latest = null) {
  if (!activeEditTarget || modalEl().hidden) return;
  const body = bodyEl();
  let slot = document.getElementById('rt-conflict-slot');
  if (!slot) {
    slot = document.createElement('div');
    slot.id = 'rt-conflict-slot';
    body.prepend(slot);
  }

  const isFem = activeEditTarget.gender === 'f';
  const label = activeEditTarget.label;

  if (mode === 'deleted') {
    slot.innerHTML = `
      <div class="rt-conflict-banner is-deleted" role="alert">
        <strong>⚠️ ${esc(label)} ${isFem ? 'נמחקה' : 'נמחק'} כרגע ברקע</strong>
        <span>הפריט כבר לא קיים ברשימה. אפשר לסגור את החלון כדי לא לשמור על רשומה שנמחקה.</span>
        <div class="rt-conflict-actions">
          <button type="button" class="sw-unlock-btn" data-action="close">סגירת החלון</button>
        </div>
      </div>
    `;
    return;
  }

  slot.innerHTML = `
    <div class="rt-conflict-banner" role="alert">
      <strong>⚠️ ${esc(label)} ${isFem ? 'עודכנה' : 'עודכן'} כרגע ברקע</strong>
      <span>השדות שכתבת לא נדרסו. אפשר לטעון את הגרסה העדכנית או להמשיך ולשמור את שלך.</span>
      <div class="rt-conflict-actions">
        <button type="button" class="sw-unlock-btn" id="rt-conflict-reload-btn">🔄 טען גרסה עדכנית</button>
      </div>
    </div>
  `;

  const reloadBtn = document.getElementById('rt-conflict-reload-btn');
  if (reloadBtn && latest) {
    reloadBtn.onclick = () => {
      activeEditTarget.reload(latest);
      showToast('הגרסה העדכנית נטענה');
    };
  }
}

export function checkActiveEditConflict(syncedTables = []) {
  if (!activeEditTarget || modalEl().hidden) return;
  if (!syncedTables.includes('__all__') && !syncedTables.includes(activeEditTarget.table)) return;

  const list = activeEditTarget.table === 'expenses' ? state.expenses : state.tasksAndBills;
  const latest = list.find(x => String(x.id) === String(activeEditTarget.id));

  if (!latest) {
    renderConflictBanner('deleted');
    return;
  }

  if (getEditFingerprint(activeEditTarget.table, latest) !== activeEditTarget.fingerprint) {
    renderConflictBanner('updated', latest);
  }
}



export function openModal(title, html) {
  activeEditTarget = null;
  titleEl().textContent = title;
  bodyEl().innerHTML = html;
  modalEl().hidden = false;
  modalEl().onpointerdown = e => {
    const active = document.activeElement;
    if (isTextInputEl(active) && !isTextInputEl(e.target)) {
      active.blur();
    }
  };
  ensureBackdropClose();
  lockBodyScroll();
}



export function closeModal() {
  activeEditTarget = null;
  if (isTextInputEl(document.activeElement)) document.activeElement.blur();
  modalEl().onpointerdown = null;
  modalEl().hidden = true;
  bodyEl().innerHTML = '';
  unlockBodyScroll();
}


export function showToast(msg, isWarn = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show' + (isWarn ? ' warn' : '');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => { el.className = 'toast'; }, 2600);
}

export function showUndoToast(msg, onUndo, durationMs = 4500) {
  const el = document.getElementById('toast');
  el.innerHTML = `
    <span class="toast-msg">${esc(msg)}</span>
    <button type="button" class="toast-undo-btn" id="toast-undo-btn">ביטול ↩️</button>
  `;
  el.className = 'toast show has-action';
  clearTimeout(window._toastTimer);

  const undoBtn = document.getElementById('toast-undo-btn');
  if (undoBtn) {
    undoBtn.onclick = e => {
      e.stopPropagation();
      clearTimeout(window._toastTimer);
      el.className = 'toast';
      if (onUndo) onUndo();
    };
  }

  window._toastTimer = setTimeout(() => {
    el.className = 'toast';
  }, durationMs);
}

/**
 * חלון התראות ותזכורות מהפעמון העליון.
 */
export function openRemindersModal() {
  const reminders = buildReminders();
  const html = reminders.length
    ? reminders.map(r => `<button class="alert-row ${r.tone}" data-action="tab" data-id="${r.tab}">${esc(r.text)}</button>`).join('')
    : `<p class="muted">הכל מסודר בבית. אין משימות באיחור או חיובים דחופים.</p>`;
  openModal('מה דורש תשומת לב', html);
}

/**
 * חלונית הגדלת תמונת פולארויד + החלפת תמונה ובחירת צבע אישי.
 */
export function openPolaroidModal(role) {
  const name = personName(role);
  const photoUrl = state.avatars?.[role];
  const initial = role === 'tomer' ? 'ת' : 'מ';
  const currentHex = (state.userColors?.[role] || '').toLowerCase();

  openModal(name, `
    <div class="polaroid-modal-wrap">
      <div
        id="polaroid-modal-preview"
        data-role="${role}"
        class="polaroid-modal-photo"
        style="${photoUrl ? `background-image:url('${photoUrl}')` : ''}"
      >
        ${photoUrl ? '' : initial}
      </div>

      <button type="button" class="btn btn-primary" data-action="upload-photo" data-id="${role}" style="width:100%;justify-content:center">
        📸 החלפת תמונה
      </button>

      <div class="polaroid-modal-colors">
        <span class="muted">צבע אישי של ${esc(name)}</span>
        <div class="color-picker-row" role="group" aria-label="בחירת צבע אישי ל${esc(name)}">
          ${USER_COLOR_PALETTE.map(c => `
            <button
              type="button"
              class="color-dot ${c.hex.toLowerCase() === currentHex ? 'on' : ''}"
              style="background:${c.hex}"
              title="${esc(c.name)}"
              aria-label="${esc(c.name)}"
              data-action="set-user-color"
              data-id="${role}"
              data-color="${c.hex}"
            ></button>
          `).join('')}
        </div>
      </div>
    </div>
  `);

  bodyEl().querySelectorAll('.color-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      bodyEl().querySelectorAll('.color-dot').forEach(d => d.classList.toggle('on', d === dot));
    });
  });
}


/**
 * פירוט כל ההוצאות שמרכיבות קטגוריה מסוימת בחודש הנבחר (או במרחב הטיול).
 */
export function openCategoryExpensesModal(category, monthYM = null) {
  const activeSpace = getActiveSpace();
  if (!activeSpace) return;

  const expenses = state.expenses
    .filter(e =>
      e.space_id === activeSpace.id &&
      e.category === category &&
      (!activeSpace.is_home || !monthYM || (e.expense_date || '').startsWith(monthYM))
    )
    .sort((a, b) =>
      (b.expense_date || '').localeCompare(a.expense_date || '') ||
      (b.created_at || '').localeCompare(a.created_at || '')
    );

  const total = expenses.reduce((s, e) => s + num(e.amount_ils), 0);
  const tomerPaid = round2(expenses.reduce((s, e) => {
    if (e.paid_by === 'tomer') return s + num(e.amount_ils);
    if (e.paid_by === 'both') return s + getMyExpenseShare(e, 'tomer').myShare;
    return s;
  }, 0));
  const meitavPaid = round2(expenses.reduce((s, e) => {
    if (e.paid_by === 'meitav') return s + num(e.amount_ils);
    if (e.paid_by === 'both') return s + getMyExpenseShare(e, 'meitav').myShare;
    return s;
  }, 0));
  const bothPaid = round2(expenses.filter(e => e.paid_by === 'both').reduce((s, e) => s + num(e.amount_ils), 0));
  const creditPaid = round2(expenses.filter(e => e.paid_by === 'credit').reduce((s, e) => s + num(e.amount_ils), 0));

  let periodLabel = activeSpace.name;
  if (activeSpace.is_home && monthYM) {
    const [y, m] = monthYM.split('-').map(Number);
    periodLabel = new Date(y, m - 1, 1).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
  }

  const icon = getCategoryIcon(category, activeSpace);
  const countLabel = expenses.length === 1 ? 'הוצאה אחת' : `${expenses.length} הוצאות`;

  openModal(`${icon} ${category} · ${periodLabel}`, `
    <div class="cat-modal-summary">
      <div class="cat-modal-total">
        <strong>${formatMoney(total)}</strong>
        <span class="muted">${countLabel}</span>
      </div>
      <div class="cat-modal-payers">
        <span class="cat-payer-chip role-tomer">תומר שילם ${formatMoney(tomerPaid)}</span>
        <span class="cat-payer-chip role-meitav">מיטב שילם ${formatMoney(meitavPaid)}</span>
        ${bothPaid > 0 ? `<span class="cat-payer-chip role-both">🤝 מתוכם ${formatMoney(bothPaid)} מקוזז</span>` : ''}
        ${creditPaid > 0 ? `<span class="cat-payer-chip role-credit">🎟️ שובר / קרדיט ${formatMoney(creditPaid)}</span>` : ''}
      </div>
    </div>

    <div class="cat-modal-list">
      ${expenses.length
        ? expenses.map(e => {
            const { myShare, myPct, isSplit } = getMyExpenseShare(e);
            const origPart = e.currency !== 'ILS' ? ` (${formatMoney(e.amount_original, e.currency)})` : '';
            const splitLabel = e.paid_by === 'credit'
              ? 'ללא התחשבנות'
              : myPct === 0
                ? 'לא עליך'
                : myPct === 100
                  ? 'עליך (100%)'
                  : `חלקך ${myPct}%`;
            const payerText = e.paid_by === 'credit'
              ? '🎟️ שובר / קרדיט'
              : e.paid_by === 'both'
                ? '🤝 שנינו (מקוזז)'
                : `שילם ${personName(e.paid_by)}`;
            return `
              <div class="list-row expense-row paid-by-${esc(e.paid_by)}">
                <div class="row-main">
                  <strong>${esc(e.title)}</strong>
                  <small>
                    <span class="payer-pill paid-by-${esc(e.paid_by)}">${payerText}</span>
                    ${formatShortDate(e.expense_date)} · ${splitLabel}
                    ${e.period_id ? '<span class="cat-archive-pill">🔒 ארכיון</span>' : ''}
                  </small>
                </div>
                <div class="row-end">
                  <b class="expense-my-share ${myShare <= 0.005 ? 'is-zero' : ''}">${formatMoney(myShare)}</b>
                  ${isSplit
                    ? `<small class="expense-total-sub">מתוך ${formatMoney(e.amount_ils)}${origPart}</small>`
                    : (e.currency !== 'ILS' ? `<small class="expense-total-sub">מקור: ${formatMoney(e.amount_original, e.currency)}</small>` : '')}
                  <div class="mini-links">
                    <button type="button" data-action="edit-expense" data-id="${e.id}">עריכה</button>
                  </div>
                </div>
              </div>
            `;
          }).join('')
        : '<p class="muted" style="padding:12px 0">אין הוצאות בקטגוריה זו בתקופה שנבחרה.</p>'}
    </div>

    <div class="form-actions" style="margin-top:14px">
      <button type="button" class="btn btn-ghost" data-action="close" style="flex:1;justify-content:center">סגירה</button>
    </div>
  `);
}

/**
 * הקפצת פתק ממו או שדרוג למשתמש המחובר עם כפתור השתקה ("אל תקפיץ לי יותר").
 */
export function openSurprisePopupModal(memo, onAfterUpdate) {
  const isUpgrade = memo.kind === 'upgrade';
  openModal(
    isUpgrade ? '🚀 שדרוג חדש באפליקציה!' : '💌 פתק ממו מחכה לך',
    `<div class="sticky-note ${isUpgrade ? 'upgrade' : ''}" style="margin-bottom:14px">
      <h4>${esc(memo.title)}</h4>
      <p style="white-space:pre-line">${esc(memo.body)}</p>
      <small class="muted">מאת ${memo.created_by === 'tomer' ? 'תומר' : 'מיטב'}</small>
    </div>
    <div class="form-actions">
      <button class="btn btn-primary" id="dismiss-popup-btn">אל תקפיץ לי את ההודעה הזו יותר</button>
      <button class="btn btn-ghost" data-action="close">השאר לתזכורת</button>
    </div>`
  );

  document.getElementById('dismiss-popup-btn').onclick = async () => {
    await api.dismissMemoPopup(memo.id);
    closeModal();
    await onAfterUpdate();
  };
}

/**
 * טופס הוספה / עריכה של הוצאה: קטגוריות דינאמיות פר-מרחב, פרצופים, שנינו (מקוזז), שובר/קרדיט, סליידר זוגי ונעילה רכה לארכיון.
 */
export function openExpenseModal(preset = {}, editExpense = null, onSaved = null) {
  const activeSpace = getActiveSpace();
  const targetSpace = (editExpense
    ? state.spaces.find(s => String(s.id) === String(editExpense.space_id))
    : activeSpace) || activeSpace;

  let spaceCats = getSpaceCategories(targetSpace);
  const defaultCat = spaceCats[0]?.name || 'אחר';

  const isArchivedExpense = Boolean(editExpense?.period_id);
  const archivedPeriod = isArchivedExpense
    ? state.periods.find(p => String(p.id) === String(editExpense.period_id))
    : null;

  const data = editExpense ? {
    title: editExpense.title,
    amount: editExpense.amount_original,
    currency: editExpense.currency || 'ILS',
    fx_rate: editExpense.fx_rate || '',
    amount_ils: editExpense.amount_ils,
    fx_pending: !!editExpense.fx_pending,
    date: editExpense.expense_date,
    paid_by: editExpense.paid_by,
    category: editExpense.category,
    tomer_pct: round2(num(editExpense.split_tomer_pct))
  } : {
    title: preset.title || '',
    amount: preset.amount || '',
    currency: preset.currency || targetSpace?.default_currency || 'ILS',
    fx_rate: '',
    amount_ils: preset.amount || '',
    fx_pending: false,
    date: preset.date || todayISO(),
    paid_by: preset.paid_by || state.user.role,
    category: preset.category || defaultCat,
    tomer_pct: 50
  };

  let tomerPct = editExpense?.paid_by === 'credit' ? 50 : Math.min(100, Math.max(0, data.tomer_pct));
  let userPickedCategory = Boolean(editExpense || preset.category);
  let exactRole = null; // 'tomer' | 'meitav' | null
  let financialLocked = isArchivedExpense;
  let isManagingCats = false;
  let isAddingCat = false;
  let newCatEmoji = '🏷️';

  const modalTitle = editExpense
    ? (isArchivedExpense ? 'עריכת הוצאה מהארכיון' : 'עריכת הוצאה')
    : 'הוספת הוצאה';

  openModal(modalTitle, `
    <form id="expense-form" class="form-stack sw-form">
      <input type="hidden" name="category" value="${esc(data.category)}">
      <input type="hidden" name="paid_by" value="${esc(data.paid_by)}">

      ${isArchivedExpense ? `
        <div class="sw-archive-banner" id="sw-archive-banner">
          <div class="sw-archive-banner-text" id="sw-archive-banner-text">
            <strong>🔒 הוצאה ממחזור סגור${archivedPeriod ? ` (${esc(archivedPeriod.title)})` : ''}</strong>
            <span>תיאור, קטגוריה ותאריך פתוחים לעריכה. הסכום והחלוקה נעולים לשמירה על ההתחשבנות.</span>
          </div>
          <button type="button" class="sw-unlock-btn" id="sw-unlock-financial">🔓 עריכת סכום בכל זאת</button>
        </div>
      ` : ''}

      <div class="sw-hero-box">
        <div class="sw-title-row">
          <button type="button" class="sw-cat-btn" id="sw-cat-btn" aria-expanded="false" title="קטגוריה: ${esc(data.category)}">
            <span id="sw-cat-icon">${getCategoryIcon(data.category, targetSpace)}</span>
            <span class="sw-cat-caret" aria-hidden="true">▾</span>
          </button>
          <input name="title" type="text" enterkeyhint="next" autocomplete="off" required value="${esc(data.title)}" placeholder="מה קניתם? (סופר, וולט, קפה...)">
        </div>

        <div id="sw-cat-grid" class="sw-cat-grid" hidden></div>

        <div class="sw-amount-row">
          <input name="amount" class="sw-amount-input" type="number" inputmode="decimal" enterkeyhint="done" step="0.01" min="0.01" required value="${data.amount}" placeholder="0.00">
          <select name="currency" class="sw-currency-select" aria-label="מטבע">
            ${Object.entries(CURRENCIES).map(([k, v]) => `<option value="${k}" ${k === data.currency ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
          <div class="sw-date-chip" title="שינוי תאריך">
            <span aria-hidden="true">📅</span>
            <span id="sw-date-label">${formatDateChip(data.date)}</span>
            <input name="date" type="date" required value="${data.date}" aria-label="תאריך ההוצאה">
          </div>
        </div>
      </div>

      <div id="fx-box" class="form-stack sw-fx-box" hidden>
        <label class="checkbox-inline">
          <input type="checkbox" name="fx_pending" ${data.fx_pending ? 'checked' : ''}>
          <span>ממתין לחיוב אשראי (אמיר לש״ח אחר כך בעריכה)</span>
        </label>
        <div class="form-row-2">
          <label>שער המרה משוער
            <input name="fx_rate" type="number" inputmode="decimal" step="0.0001" min="0" value="${data.fx_rate}" placeholder="למשל 3.65">
          </label>
          <label>סכום סופי בש״ח (₪)
            <input name="amount_ils" type="number" inputmode="decimal" step="0.01" min="0" value="${data.amount_ils}">
          </label>
        </div>
      </div>

      <div id="sw-payer-section">
        <span class="sw-section-label">מי שילם?</span>
        <div class="sw-payer-grid sw-payer-grid-4" id="sw-payer-cards">
          <button type="button" class="sw-payer-card role-tomer ${data.paid_by === 'tomer' ? 'on' : ''}" data-paid="tomer">
            ${renderAvatarCircle('tomer')}
            <span class="sw-payer-name">תומר</span>
            <span class="sw-payer-check" aria-hidden="true">✓</span>
          </button>
          <button type="button" class="sw-payer-card role-meitav ${data.paid_by === 'meitav' ? 'on' : ''}" data-paid="meitav">
            ${renderAvatarCircle('meitav')}
            <span class="sw-payer-name">מיטב</span>
            <span class="sw-payer-check" aria-hidden="true">✓</span>
          </button>
          <button type="button" class="sw-payer-card sw-payer-both role-both ${data.paid_by === 'both' ? 'on' : ''}" data-paid="both">
            <span class="sw-avatar role-both" aria-hidden="true">🤝</span>
            <span class="sw-payer-name">שנינו <small class="sw-payer-sub">(מקוזז)</small></span>
            <span class="sw-payer-check" aria-hidden="true">✓</span>
          </button>
          <button type="button" class="sw-payer-card sw-payer-credit role-credit ${data.paid_by === 'credit' ? 'on' : ''}" data-paid="credit">
            <span class="sw-avatar role-credit" aria-hidden="true">🎟️</span>
            <span class="sw-payer-name">שובר <small class="sw-payer-sub">(וולט / BuyMe)</small></span>
            <span class="sw-payer-check" aria-hidden="true">✓</span>
          </button>
        </div>
      </div>

      <div class="sw-split-card" id="sw-split-section">
        <div class="sw-split-head">
          <span class="sw-section-label" style="margin:0">חלוקת ההוצאה</span>
          <button type="button" class="sw-half-btn" id="sw-snap-half">חצי-חצי (50/50)</button>
        </div>

        <div class="sw-slider-stage" dir="ltr">
          <button type="button" class="sw-end-face" id="sw-snap-meitav" title="100% על מיטב">
            ${renderAvatarCircle('meitav', 'sm')}
          </button>
          <div class="sw-range-wrap">
            <span class="sw-center-tick" aria-hidden="true"></span>
            <input type="range" id="sw-split-slider" class="sw-range" min="0" max="100" step="0.01" value="${tomerPct}" aria-label="יחס החלוקה בין מיטב לתומר">
          </div>
          <button type="button" class="sw-end-face" id="sw-snap-tomer" title="100% על תומר">
            ${renderAvatarCircle('tomer', 'sm')}
          </button>
        </div>

        <div class="sw-shares-row">
          <button type="button" class="sw-share-pill role-tomer" id="sw-share-tomer" title="לחיצה להזנת סכום מדויק לתומר"></button>
          <button type="button" class="sw-share-pill role-meitav" id="sw-share-meitav" title="לחיצה להזנת סכום מדויק למיטב"></button>
        </div>

        <div id="sw-exact-box" class="sw-exact-box" hidden>
          <label style="flex:1;margin:0">
            <span id="sw-exact-label" style="font-size:12px;color:var(--muted)">החלק של תומר (₪)</span>
            <input type="number" id="sw-exact-input" inputmode="decimal" enterkeyhint="done" step="0.01" min="0" placeholder="0.00">
          </label>
          <button type="button" class="btn btn-ghost" id="sw-exact-close" style="padding:8px 12px">סיום</button>
        </div>

        <div class="sw-debt-line" id="split-debt-line"></div>
      </div>

      <div class="sw-credit-note" id="sw-credit-note" hidden>
        <strong>🎟️ נרשם במעקב ההוצאות והקטגוריות בלבד</strong>
        <span>ללא חלוקה וללא השפעה על המאזן הזוגי.</span>
      </div>

      <div class="form-actions sw-sticky-actions">
        <button type="submit" class="btn btn-primary" id="save-exp-btn" style="flex:1;justify-content:center">שמירת הוצאה</button>
        <button type="button" class="btn btn-ghost" data-action="close">ביטול</button>
      </div>
    </form>
  `);

    if (editExpense) {
    activeEditTarget = {
      table: 'expenses',
      id: editExpense.id,
      label: 'ההוצאה',
      gender: 'f',
      fingerprint: getEditFingerprint('expenses', editExpense),
      reload: latest => openExpenseModal({}, latest, onSaved)
    };
  }


  const form = document.getElementById('expense-form');
  const catBtn = document.getElementById('sw-cat-btn');
  const catGrid = document.getElementById('sw-cat-grid');
  const payerSection = document.getElementById('sw-payer-section');
  const splitSection = document.getElementById('sw-split-section');
  const creditNote = document.getElementById('sw-credit-note');
  const fxBox = document.getElementById('fx-box');
  const slider = document.getElementById('sw-split-slider');
  const snapHalfBtn = document.getElementById('sw-snap-half');
  const snapTomerBtn = document.getElementById('sw-snap-tomer');
  const snapMeitavBtn = document.getElementById('sw-snap-meitav');
  const shareTomerBtn = document.getElementById('sw-share-tomer');
  const shareMeitavBtn = document.getElementById('sw-share-meitav');
  const exactBox = document.getElementById('sw-exact-box');
  const exactInput = document.getElementById('sw-exact-input');
  const exactLabel = document.getElementById('sw-exact-label');

  if (editExpense && editExpense.currency !== 'ILS') {
    form.amount_ils.dataset.manual = '1';
  }

  // סגירה מיידית של המקלדת באייפון בכל נגיעה מחוץ לשדות טקסט (בלי לבזבז לחיצה)
  modalEl().onpointerdown = e => {
    const active = document.activeElement;
    if (isTextInputEl(active) && !isTextInputEl(e.target)) {
      active.blur();
    }
  };

  // מעבר חלק מהתיאור לסכום בלחיצה על Enter / הבא במקלדת
  form.title.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!financialLocked && !form.amount.value) form.amount.focus();
      else form.title.blur();
    }
  });

  form.amount.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      form.amount.blur();
    }
  });

  exactInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      exactInput.blur();
      exactRole = null;
      exactBox.hidden = true;
    }
  });

  const setCategory = catName => {
    form.category.value = catName;
    const found = spaceCats.find(c => c.name === catName);
    document.getElementById('sw-cat-icon').textContent = found?.icon || getCategoryIcon(catName, targetSpace);
    catBtn.title = `קטגוריה: ${catName}`;
    catGrid.querySelectorAll('.sw-cat-opt[data-cat]').forEach(b => {
      b.classList.toggle('on', b.dataset.cat === catName);
    });
  };

  const renderCategoryGrid = () => {
    const selectedCat = form.category.value;
    const canDelete = spaceCats.length > 1;

    catGrid.innerHTML = `
      <div class="sw-cat-grid-head">
        <span class="sw-cat-grid-label">קטגוריות · ${esc(targetSpace?.name || 'מרחב')}</span>
        <button type="button" class="sw-cat-manage-btn ${isManagingCats ? 'on' : ''}" id="sw-cat-manage-toggle">
          ${isManagingCats ? '✓ סיום עריכה' : '⚙️ עריכה'}
        </button>
      </div>

      ${spaceCats.map(c => `
        <button
          type="button"
          class="sw-cat-opt ${c.name === selectedCat ? 'on' : ''} ${isManagingCats ? 'is-managing' : ''}"
          data-cat="${esc(c.name)}"
          title="${isManagingCats ? `מחיקת ${esc(c.name)}` : esc(c.name)}"
        >
          ${isManagingCats && canDelete ? '<span class="sw-cat-del-badge" aria-hidden="true">✕</span>' : ''}
          <span>${esc(c.icon)}</span>
          <small>${esc(c.name)}</small>
        </button>
      `).join('')}

      ${!isManagingCats ? `
        <button type="button" class="sw-cat-opt sw-cat-add-btn ${isAddingCat ? 'on' : ''}" id="sw-cat-open-add">
          <span>＋</span>
          <small>חדשה</small>
        </button>
      ` : ''}

      <div class="sw-cat-add-box" id="sw-cat-add-box" ${isAddingCat ? '' : 'hidden'}>
        <div class="sw-cat-add-row">
          <input
            type="text"
            id="sw-new-cat-name"
            maxlength="24"
            enterkeyhint="done"
            autocomplete="off"
            placeholder="שם קטגוריה חדשה (למשל: פארם, מתנות)..."
          >
          <button type="button" class="btn btn-primary sw-cat-save-btn" id="sw-new-cat-save">הוסף</button>
        </div>
        <div class="sw-emoji-row" id="sw-emoji-row" role="group" aria-label="בחירת אייקון לקטגוריה">
          ${CATEGORY_EMOJI_CHOICES.map(em => `
            <button type="button" class="sw-emoji-btn ${em === newCatEmoji ? 'on' : ''}" data-emoji="${em}">${em}</button>
          `).join('')}
        </div>
      </div>
    `;

    const manageBtn = document.getElementById('sw-cat-manage-toggle');
    if (manageBtn) {
      manageBtn.onclick = () => {
        isManagingCats = !isManagingCats;
        if (isManagingCats) isAddingCat = false;
        renderCategoryGrid();
      };
    }

    catGrid.querySelectorAll('.sw-cat-opt[data-cat]').forEach(btn => {
      btn.onclick = async () => {
        const catName = btn.dataset.cat;
        if (isManagingCats) {
          if (spaceCats.length <= 1) {
            showToast('חייבת להישאר לפחות קטגוריה אחת', true);
            return;
          }
          const prevCats = [...spaceCats];
          const nextCats = spaceCats.filter(c => c.name !== catName);
          spaceCats = nextCats;
          if (form.category.value === catName) {
            setCategory(nextCats[0].name);
          }
          renderCategoryGrid();
          try {
            await api.updateSpaceCategories(targetSpace.id, nextCats);
            showToast(`הקטגוריה "${catName}" הוסרה מהרשימה`);
          } catch (err) {
            spaceCats = prevCats;
            renderCategoryGrid();
            showToast('שגיאה במחיקת קטגוריה: ' + err.message, true);
          }
          return;
        }

        userPickedCategory = true;
        setCategory(catName);
        catGrid.hidden = true;
        catBtn.setAttribute('aria-expanded', 'false');
      };
    });

    const openAddBtn = document.getElementById('sw-cat-open-add');
    if (openAddBtn) {
      openAddBtn.onclick = () => {
        isAddingCat = !isAddingCat;
        renderCategoryGrid();
        if (isAddingCat) {
          document.getElementById('sw-new-cat-name')?.focus();
        }
      };
    }

    const emojiRow = document.getElementById('sw-emoji-row');
    if (emojiRow) {
      emojiRow.querySelectorAll('.sw-emoji-btn').forEach(btn => {
        btn.onclick = () => {
          newCatEmoji = btn.dataset.emoji;
          emojiRow.querySelectorAll('.sw-emoji-btn').forEach(b => b.classList.toggle('on', b === btn));
        };
      });
    }

    const newCatInput = document.getElementById('sw-new-cat-name');
    const saveNewCatBtn = document.getElementById('sw-new-cat-save');

    const submitNewCategory = async () => {
      const name = (newCatInput?.value || '').trim();
      if (!name) {
        newCatInput?.focus();
        return;
      }
      if (spaceCats.some(c => c.name.toLowerCase() === name.toLowerCase())) {
        showToast('קטגוריה בשם הזה כבר קיימת במרחב', true);
        newCatInput?.focus();
        return;
      }

      if (saveNewCatBtn) saveNewCatBtn.disabled = true;
      const prevCats = [...spaceCats];
      const newEntry = { name, icon: newCatEmoji || '🏷️' };
      const otherIdx = spaceCats.findIndex(c => c.name === 'אחר');
      const nextCats = otherIdx >= 0
        ? [...spaceCats.slice(0, otherIdx), newEntry, ...spaceCats.slice(otherIdx)]
        : [...spaceCats, newEntry];

      try {
        await api.updateSpaceCategories(targetSpace.id, nextCats);
        spaceCats = nextCats;
        isAddingCat = false;
        newCatEmoji = '🏷️';
        userPickedCategory = true;
        setCategory(name);
        catGrid.hidden = true;
        catBtn.setAttribute('aria-expanded', 'false');
        showToast(`הקטגוריה "${name}" נוספה למרחב`);
      } catch (err) {
        spaceCats = prevCats;
        if (saveNewCatBtn) saveNewCatBtn.disabled = false;
        showToast('שגיאה בשמירת הקטגוריה: ' + err.message, true);
      }
    };

    if (saveNewCatBtn) saveNewCatBtn.onclick = submitNewCategory;
    if (newCatInput) {
      newCatInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          submitNewCategory();
        }
      });
    }
  };

  const applyFinancialLockUI = () => {
    form.amount.disabled = financialLocked;
    form.currency.disabled = financialLocked;
    form.fx_pending.disabled = financialLocked;
    form.fx_rate.disabled = financialLocked;
    form.amount_ils.disabled = financialLocked;
    slider.disabled = financialLocked;

    form.amount.classList.toggle('is-locked-field', financialLocked);
    form.currency.classList.toggle('is-locked-field', financialLocked);
    fxBox.classList.toggle('is-locked-block', financialLocked);
    payerSection.classList.toggle('is-locked-block', financialLocked);
    splitSection.classList.toggle('is-locked-block', financialLocked);
    creditNote.classList.toggle('is-locked-block', financialLocked);

    form.querySelectorAll('#sw-payer-cards button, #sw-snap-half, #sw-snap-tomer, #sw-snap-meitav, #sw-share-tomer, #sw-share-meitav')
      .forEach(btn => { btn.disabled = financialLocked; });

    if (financialLocked) {
      exactRole = null;
      exactBox.hidden = true;
    }
  };

  const unlockBtn = document.getElementById('sw-unlock-financial');
  if (unlockBtn) {
    unlockBtn.onclick = () => {
      financialLocked = false;
      const banner = document.getElementById('sw-archive-banner');
      const bannerText = document.getElementById('sw-archive-banner-text');
      banner.classList.add('is-unlocked');
      bannerText.innerHTML = `
        <strong>🔓 עריכת סכום וחלוקה פתוחה</strong>
        <span>השינוי יעדכן את ההיסטוריה והגרפים בלבד, ולא ישנה את המאזן הפתוח כרגע.</span>
      `;
      unlockBtn.hidden = true;
      applyFinancialLockUI();
    };
  }

  const syncFormUI = e => {
    if (e?.target?.name === 'amount_ils') e.target.dataset.manual = '1';
    if (e?.target?.name === 'fx_rate') delete form.amount_ils.dataset.manual;

    if (e?.target?.name === 'title' && !userPickedCategory) {
      const autoCat = detectCategoryFromTitle(form.title.value, spaceCats);
      if (autoCat) setCategory(autoCat);
    }

    document.getElementById('sw-date-label').textContent = formatDateChip(form.date.value);

    const isFx = form.currency.value !== 'ILS';
    fxBox.hidden = !isFx;

    const amt = num(form.amount.value);
    if (!isFx) {
      form.amount_ils.value = amt || '';
    } else if (!form.amount_ils.dataset.manual) {
      const rate = num(form.fx_rate.value) || 1;
      form.amount_ils.value = amt ? round2(amt * rate) : '';
    }

    const ils = num(form.amount_ils.value);
    const pct = Math.min(100, Math.max(0, round2(tomerPct)));
    const meitavPct = round2(100 - pct);
    const tomerPart = round2((ils * pct) / 100);
    const meitavPart = round2(ils - tomerPart);

    // עדכון צביעת פס הסליידר מהאמצע החוצה (ימין = תומר, שמאל = מיטב)
    slider.value = pct;
    const track = '#E4DDD1';
    if (pct > 50) {
      slider.style.background = `linear-gradient(to right, ${track} 0%, ${track} 50%, var(--tomer-color) 50%, var(--tomer-color) ${pct}%, ${track} ${pct}%, ${track} 100%)`;
      slider.style.setProperty('--thumb-color', 'var(--tomer-color)');
    } else if (pct < 50) {
      slider.style.background = `linear-gradient(to right, ${track} 0%, ${track} ${pct}%, var(--meitav-color) ${pct}%, var(--meitav-color) 50%, ${track} 50%, ${track} 100%)`;
      slider.style.setProperty('--thumb-color', 'var(--meitav-color)');
    } else {
      slider.style.background = track;
      slider.style.setProperty('--thumb-color', 'var(--theme-main)');
    }

    snapTomerBtn.classList.toggle('is-active', pct > 50);
    snapTomerBtn.classList.toggle('is-dim', pct === 0);
    snapMeitavBtn.classList.toggle('is-active', pct < 50);
    snapMeitavBtn.classList.toggle('is-dim', pct === 100);
    snapHalfBtn.classList.toggle('on', pct === 50);

    const fmtPct = v => (Number.isInteger(v) ? `${v}%` : `${v.toFixed(1)}%`);
    shareTomerBtn.innerHTML = `<strong>תומר ${fmtPct(pct)}</strong><span>${ils > 0 ? formatMoney(tomerPart) : '₪0'}</span>`;
    shareMeitavBtn.innerHTML = `<strong>מיטב ${fmtPct(meitavPct)}</strong><span>${ils > 0 ? formatMoney(meitavPart) : '₪0'}</span>`;
    shareTomerBtn.classList.toggle('is-zero', pct === 0);
    shareMeitavBtn.classList.toggle('is-zero', meitavPct === 0);

    const paidBy = form.paid_by.value;
    const isCredit = paidBy === 'credit';
    splitSection.hidden = isCredit;
    creditNote.hidden = !isCredit;
    if (isCredit) {
      exactRole = null;
      exactBox.hidden = true;
    }

    const debtLineEl = document.getElementById('split-debt-line');
    if (isArchivedExpense) {
      debtLineEl.textContent = 'מחזור סגור · השמירה לא תשנה את המאזן הפתוח';
    } else if (paidBy === 'both') {
      debtLineEl.textContent = '🤝 הוצאה מקוזזת — נספרת בחלק של כל אחד ללא שינוי במאזן';
    } else if (ils <= 0) {
      debtLineEl.textContent = 'הזינו סכום לראות את ההשפעה על המאזן';
    } else if (paidBy === 'tomer') {
      debtLineEl.textContent = meitavPart > 0.01
        ? `מיטב חייב לתומר ${formatMoney(meitavPart)}`
        : 'הוצאה אישית של תומר (ללא שינוי במאזן)';
    } else if (paidBy === 'meitav') {
      debtLineEl.textContent = tomerPart > 0.01
        ? `תומר חייב למיטב ${formatMoney(tomerPart)}`
        : 'הוצאה אישית של מיטב (ללא שינוי במאזן)';
    }
  };

  catBtn.onclick = () => {
    const nextOpen = catGrid.hidden;
    if (nextOpen) {
      isManagingCats = false;
      isAddingCat = false;
      renderCategoryGrid();
    }
    catGrid.hidden = !nextOpen;
    catBtn.setAttribute('aria-expanded', String(nextOpen));
  };

  form.querySelectorAll('#sw-payer-cards button').forEach(btn => {
    btn.onclick = () => {
      if (financialLocked) return;
      form.paid_by.value = btn.dataset.paid;
      form.querySelectorAll('#sw-payer-cards button').forEach(b => b.classList.toggle('on', b === btn));
      syncFormUI();
    };
  });

  slider.addEventListener('input', () => {
    if (financialLocked) return;
    tomerPct = Math.round(num(slider.value) / 5) * 5;
    exactRole = null;
    exactBox.hidden = true;
    syncFormUI();
  });

  snapHalfBtn.onclick = () => {
    if (financialLocked) return;
    tomerPct = 50;
    exactRole = null;
    exactBox.hidden = true;
    syncFormUI();
  };
  snapTomerBtn.onclick = () => {
    if (financialLocked) return;
    tomerPct = 100;
    exactRole = null;
    exactBox.hidden = true;
    syncFormUI();
  };
  snapMeitavBtn.onclick = () => {
    if (financialLocked) return;
    tomerPct = 0;
    exactRole = null;
    exactBox.hidden = true;
    syncFormUI();
  };

  const openExactEditor = role => {
    if (financialLocked) return;
    const ils = num(form.amount_ils.value);
    if (ils <= 0) {
      form.amount.focus();
      showToast('הזינו קודם סכום כולל');
      return;
    }
    if (exactRole === role && !exactBox.hidden) {
      exactRole = null;
      exactBox.hidden = true;
      return;
    }
    exactRole = role;
    exactLabel.textContent = role === 'tomer' ? 'החלק המדויק של תומר (₪)' : 'החלק המדויק של מיטב (₪)';
    const currentPart = role === 'tomer'
      ? round2((ils * tomerPct) / 100)
      : round2(ils - (ils * tomerPct) / 100);
    exactInput.value = currentPart;
    exactBox.hidden = false;
    exactInput.focus();
    exactInput.select();
  };

  shareTomerBtn.onclick = () => openExactEditor('tomer');
  shareMeitavBtn.onclick = () => openExactEditor('meitav');

  document.getElementById('sw-exact-close').onclick = () => {
    exactRole = null;
    exactBox.hidden = true;
  };

  exactInput.addEventListener('input', () => {
    if (financialLocked) return;
    const ils = num(form.amount_ils.value);
    if (ils <= 0 || !exactRole) return;
    const part = Math.min(ils, Math.max(0, num(exactInput.value)));
    tomerPct = exactRole === 'tomer'
      ? round2((part / ils) * 100)
      : round2(((ils - part) / ils) * 100);
    syncFormUI();
  });

  form.addEventListener('input', e => {
    if (e.target === slider || e.target === exactInput || e.target.id === 'sw-new-cat-name') return;
    syncFormUI(e);
  });
  form.addEventListener('change', e => {
    if (e.target.id === 'sw-new-cat-name') return;
    syncFormUI(e);
  });

  renderCategoryGrid();
  syncFormUI();
  applyFinancialLockUI();

  form.onsubmit = async e => {
    e.preventDefault();
    const btn = document.getElementById('save-exp-btn');
    btn.disabled = true;

    const fd = new FormData(form);
    const useOriginalFinancials = financialLocked && editExpense;

    let payload;
    if (useOriginalFinancials) {
      payload = {
        space_id: editExpense.space_id,
        title: fd.get('title').trim(),
        category: fd.get('category'),
        expense_date: fd.get('date'),
        paid_by: editExpense.paid_by,
        amount_original: editExpense.amount_original,
        currency: editExpense.currency || 'ILS',
        fx_rate: editExpense.fx_rate ?? null,
        amount_ils: editExpense.amount_ils,
        fx_pending: !!editExpense.fx_pending,
        split_tomer_pct: editExpense.split_tomer_pct
      };
    } else {
      const currency = form.currency.value;
      const amountOrig = num(form.amount.value);
      const rate = currency === 'ILS' ? 1 : (num(form.fx_rate.value) || null);
      const amountIls = currency === 'ILS' ? amountOrig : (num(form.amount_ils.value) || amountOrig);
      const paidBy = form.paid_by.value;
      const pct = paidBy === 'credit' ? 0 : Math.min(100, Math.max(0, round2(tomerPct)));

      payload = {
        space_id: editExpense ? editExpense.space_id : activeSpace.id,
        title: fd.get('title').trim(),
        category: fd.get('category'),
        paid_by: paidBy,
        amount_original: amountOrig,
        currency,
        fx_rate: rate,
        amount_ils: round2(amountIls),
        fx_pending: currency !== 'ILS' && form.fx_pending.checked,
        split_tomer_pct: pct,
        expense_date: fd.get('date')
      };
    }

    try {
      await api.saveExpense(payload, editExpense?.id || null);
      closeModal();
      showToast(isArchivedExpense ? 'ההוצאה בארכיון עודכנה' : (editExpense ? 'ההוצאה עודכנה' : 'ההוצאה נשמרה'));
      if (onSaved) await onSaved();
    } catch (err) {
      btn.disabled = false;
      showToast('שגיאה בשמירה: ' + err.message, true);
    }
  };
}

export function openResetPeriodModal(spaceId, netTomer, onDone) {
  const defaultTitle = `סגירה · ${new Date().toLocaleDateString('he-IL', { month: 'long', year: 'numeric' })}`;
  openModal('סגירת מחזור התחשבנות ואיפוס', `
    <form id="reset-form" class="form-stack">
      <p class="muted">כל ההוצאות הפתוחות במרחב יועברו לארכיון המחזורים הסגורים (שום דבר לא נמחק), והיתרה תתאפס ל-₪0.</p>
      <label>שם למחזור הנסגר
        <input name="title" required value="${esc(defaultTitle)}">
      </label>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">סגירה ואיפוס יתרה</button>
        <button type="button" class="btn btn-ghost" data-action="close">ביטול</button>
      </div>
    </form>
  `);
  document.getElementById('reset-form').onsubmit = async e => {
    e.preventDefault();
    const title = new FormData(e.target).get('title').trim();
    await api.closeSettlementPeriod(spaceId, title, netTomer);
    closeModal();
    showToast('המחזור נסגר והיתרה אופסה!');
    await onDone();
  };
}

export function openNewProductModal(onDone) {
  openModal('הוספת מוצר קבוע לרשימה', `
    <form id="prod-form" class="form-stack">
      <label>שם המוצר
        <input name="title" required placeholder="למשל: חלב 3%, ביצים, מלפפונים">
      </label>
      <label>מחלקה בסופר
        <select name="department">${SHOP_DEPARTMENTS.map(d => `<option>${d}</option>`).join('')}</select>
      </label>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">שמירה</button>
        <button type="button" class="btn btn-ghost" data-action="close">ביטול</button>
      </div>
    </form>
  `);
  document.getElementById('prod-form').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await api.addFrequentProduct(fd.get('title').trim(), fd.get('department'));
    closeModal();
    showToast('נוסף למוצרים הקבועים');
    await onDone();
  };
}

export function openTaskBillModal(type = 'task', editItem = null, onDone = null) {
  const isBill = (editItem?.item_type || type) === 'bill';
  openModal(editItem ? 'עריכה' : (isBill ? 'חשבון חדש לתשלום' : 'משימה חדשה'), `
    <form id="tb-form" class="form-stack">
            <label>${isBill ? 'שם החשבון' : 'מה המשימה?'}
        <input name="title" enterkeyhint="done" autocomplete="off" required value="${esc(editItem?.title || '')}" placeholder="${isBill ? 'למשל: ועד בית, ארנונה, חשמל' : 'למשל: להזמין טכנאי תמי 4'}">
      </label>
      <div class="form-row-2">
        <label>אחראי
          <select name="assigned_to">
            <option value="tomer" ${editItem?.assigned_to === 'tomer' ? 'selected' : ''}>תומר</option>
            <option value="meitav" ${editItem?.assigned_to === 'meitav' ? 'selected' : ''}>מיטב</option>
            <option value="both" ${editItem?.assigned_to === 'both' ? 'selected' : ''}>שנינו</option>
          </select>
        </label>
        <label>תאריך יעד
          <input name="due_date" type="date" value="${editItem?.due_date || todayISO()}">
        </label>
      </div>
      <div class="form-row-2">
        <label>תדירות חוזרת
          <select name="recurrence">
            <option value="none" ${editItem?.recurrence === 'none' ? 'selected' : ''}>חד-פעמי</option>
            <option value="weekly" ${editItem?.recurrence === 'weekly' ? 'selected' : ''}>כל שבוע</option>
            <option value="monthly" ${editItem?.recurrence === 'monthly' ? 'selected' : ''}>כל חודש</option>
            <option value="bimonthly" ${editItem?.recurrence === 'bimonthly' ? 'selected' : ''}>דו-חודשי (מים/חשמל)</option>
          </select>
        </label>
                ${isBill ? `<label>סכום משוער (₪)<input name="estimated_amount_ils" type="number" inputmode="decimal" enterkeyhint="done" step="0.01" value="${editItem?.estimated_amount_ils || ''}"></label>` : '<div></div>'}
      </div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">שמירה</button>
        <button type="button" class="btn btn-ghost" data-action="close">ביטול</button>
      </div>
    </form>
  `);
    if (editItem) {
    activeEditTarget = {
      table: 'tasks_and_bills',
      id: editItem.id,
      label: isBill ? 'החשבון' : 'המשימה',
      gender: isBill ? 'm' : 'f',
      fingerprint: getEditFingerprint('tasks_and_bills', editItem),
      reload: latest => openTaskBillModal(latest.item_type, latest, onDone)
    };
  }
  document.getElementById('tb-form').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await api.saveTaskOrBill({
      item_type: isBill ? 'bill' : 'task',
      title: fd.get('title').trim(),
      assigned_to: fd.get('assigned_to'),
      due_date: fd.get('due_date') || null,
      recurrence: fd.get('recurrence'),
      estimated_amount_ils: isBill ? (num(fd.get('estimated_amount_ils')) || null) : null
    }, editItem?.id || null);
    closeModal();
    showToast('נשמר בהצלחה');
    if (onDone) await onDone();
  };
}

export function openTripModal(onDone) {
  openModal('פתיחת מרחב טיול חדש ✈️', `
    <form id="trip-form" class="form-stack">
      <label>שם הטיול / היעד
        <input name="name" required placeholder="למשל: תאילנד 2027, ונציה">
      </label>
      <div class="form-row-2">
        <label>אייקון
          <input name="icon" value="✈️" maxlength="4">
        </label>
        <label>מטבע עיקרי בטיול
          <select name="default_currency">
            ${Object.entries(CURRENCIES).map(([k, v]) => `<option value="${k}" ${k === 'THB' ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">יצירת מרחב טיול</button>
        <button type="button" class="btn btn-ghost" data-action="close">ביטול</button>
      </div>
    </form>
  `);
  document.getElementById('trip-form').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const created = await api.createSpace({
      name: fd.get('name').trim(),
      icon: fd.get('icon').trim() || '✈️',
      is_home: false,
      default_currency: fd.get('default_currency'),
      categories: DEFAULT_TRIP_CATEGORIES
    });
    state.activeSpaceId = created.id;
    closeModal();
    showToast('מרחב הטיול נפתח!');
    await onDone();
  };
}

export function openSurpriseFormModal(onDone) {
  const isTomer = state.user.role === 'tomer';
  const defaultTarget = isTomer ? 'meitav' : 'tomer';
  openModal('השארת פתק ממו / שדרוג', `
    <form id="memo-form" class="form-stack">
      <div class="form-row-2">
        <label>סוג הפתק
          <select name="kind">
            <option value="memo">פתק ממו אישי 💌</option>
            ${isTomer ? '<option value="upgrade">הודעת שדרוג באפליקציה 🚀</option>' : ''}
          </select>
        </label>
        <label>עבור מי?
          <select name="target_user">
            <option value="meitav" ${defaultTarget === 'meitav' ? 'selected' : ''}>מיטב</option>
            <option value="tomer" ${defaultTarget === 'tomer' ? 'selected' : ''}>תומר</option>
          </select>
        </label>
      </div>
      <label>כותרת
        <input name="title" required placeholder="למשל: הזמנתי לנו מקום לשישי בערב!">
      </label>
      <label>תוכן ההודעה
        <textarea name="body" rows="3" required placeholder="כתוב כאן את ההודעה..."></textarea>
      </label>
      <div class="form-row-2">
        <label>מתי להקפיץ?
          <select name="release_condition" id="rel-cond">
            <option value="immediate">מיד בכניסה הבאה</option>
            <option value="on_date">בתאריך מסוים</option>
            <option value="on_zero_balance">כשהמאזן בבית יתאפס ל-₪0</option>
          </select>
        </label>
        <label id="rel-date-box" hidden>תאריך שחרור
          <input name="release_date" type="date" value="${todayISO()}">
        </label>
      </div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">הצמדה ללוח</button>
        <button type="button" class="btn btn-ghost" data-action="close">ביטול</button>
      </div>
    </form>
  `);
  document.getElementById('rel-cond').onchange = e => {
    document.getElementById('rel-date-box').hidden = e.target.value !== 'on_date';
  };
  document.getElementById('memo-form').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await api.createMemoOrUpgrade({
      kind: fd.get('kind'),
      title: fd.get('title').trim(),
      body: fd.get('body').trim(),
      created_by: state.user.role,
      target_user: fd.get('target_user'),
      release_condition: fd.get('release_condition'),
      release_date: fd.get('release_condition') === 'on_date' ? fd.get('release_date') : null
    });
    closeModal();
    showToast('הפתק הוצמד ללוח!');
    await onDone();
  };
}
