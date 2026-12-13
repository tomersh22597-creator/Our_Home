import { CURRENCIES, EXPENSE_CATEGORIES, SHOP_DEPARTMENTS } from '../config.js';
import { state, getActiveSpace } from '../state.js';
import { esc, num, round2, formatMoney, todayISO, buildReminders } from '../utils.js';
import * as api from '../api.js';

const modalEl = () => document.getElementById('modal');
const titleEl = () => document.getElementById('modal-title');
const bodyEl = () => document.getElementById('modal-body');

export function openModal(title, html) {
  titleEl().textContent = title;
  bodyEl().innerHTML = html;
  modalEl().hidden = false;
}

export function closeModal() {
  modalEl().hidden = true;
  bodyEl().innerHTML = '';
}

export function showToast(msg, isWarn = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show' + (isWarn ? ' warn' : '');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => { el.className = 'toast'; }, 2600);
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
 * טופס הוספה / עריכה של הוצאה (כולל המרת מט"ח ידנית לש"ח לאחר חיוב אשראי).
 */
export function openExpenseModal(preset = {}, editExpense = null, onSaved = null) {
  const activeSpace = getActiveSpace();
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
    split_mode: num(editExpense.split_tomer_pct) === 50 ? 'half' : 'percent',
    tomer_share: editExpense.split_tomer_pct
  } : {
    title: preset.title || '',
    amount: preset.amount || '',
    currency: preset.currency || activeSpace?.default_currency || 'ILS',
    fx_rate: '',
    amount_ils: preset.amount || '',
    fx_pending: false,
    date: preset.date || todayISO(),
    paid_by: preset.paid_by || state.user.role,
    category: preset.category || 'סופר',
    split_mode: 'half',
    tomer_share: 50
  };

  openModal(editExpense ? 'עריכת הוצאה והמרת מט״ח' : 'הוספת הוצאה חדשה', `
    <form id="expense-form" class="form-stack">
      <label>על מה שילמנו?
        <input name="title" required value="${esc(data.title)}" placeholder="למשל: קניות לשבת, ארוחת ערב">
      </label>

      <div class="form-row-2">
        <label>סכום
          <input name="amount" type="number" step="0.01" min="0.01" required value="${data.amount}">
        </label>
        <label>מטבע
          <select name="currency">
            ${Object.entries(CURRENCIES).map(([k, v]) => `<option value="${k}" ${k === data.currency ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
        </label>
      </div>

      <div id="fx-box" class="form-stack" style="background:var(--bg-linen);padding:12px;border-radius:12px">
        <label class="checkbox-inline">
          <input type="checkbox" name="fx_pending" ${data.fx_pending ? 'checked' : ''}>
          <span>ממתין לחיוב אשראי (אמיר לש״ח אחר כך בעריכה)</span>
        </label>
        <div class="form-row-2">
          <label>שער המרה משוער
            <input name="fx_rate" type="number" step="0.0001" min="0" value="${data.fx_rate}" placeholder="למשל 3.65">
          </label>
          <label>סכום סופי בש״ח (₪)
            <input name="amount_ils" type="number" step="0.01" min="0" value="${data.amount_ils}">
          </label>
        </div>
        <p class="hint">כשיירד החיוב באשראי, ערוך הוצאה זו, הזן את הסכום המדויק בש״ח והסר את סימון ההמתנה.</p>
      </div>

      <div class="form-row-2">
        <label>מי שילם?
          <select name="paid_by">
            <option value="tomer" ${data.paid_by === 'tomer' ? 'selected' : ''}>תומר</option>
            <option value="meitav" ${data.paid_by === 'meitav' ? 'selected' : ''}>מיטב</option>
          </select>
        </label>
        <label>תאריך
          <input name="date" type="date" required value="${data.date}">
        </label>
      </div>

      <div class="form-row-2">
        <label>אופן חלוקה
          <select name="split_mode">
            <option value="half" ${data.split_mode === 'half' ? 'selected' : ''}>חצי-חצי (50% / 50%)</option>
            <option value="percent" ${data.split_mode === 'percent' ? 'selected' : ''}>לפי אחוזים</option>
            <option value="exact">סכום מדויק בש״ח</option>
          </select>
        </label>
        <label id="share-wrapper">
          <span id="share-label">חלק של תומר (%)</span>
          <input name="tomer_share" type="number" step="0.01" min="0" value="${data.tomer_share}">
        </label>
      </div>
      <p class="hint" id="split-preview"></p>

      <label>קטגוריה
        <select name="category">
          ${EXPENSE_CATEGORIES.map(c => `<option value="${c}" ${c === data.category ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </label>

      <div class="form-actions">
        <button type="submit" class="btn btn-primary" id="save-exp-btn">שמירת הוצאה</button>
        <button type="button" class="btn btn-ghost" data-action="close">ביטול</button>
      </div>
    </form>
  `);

  const form = document.getElementById('expense-form');
  const syncFormUI = e => {
    if (e?.target?.name === 'amount_ils') e.target.dataset.manual = '1';
    const isFx = form.currency.value !== 'ILS';
    document.getElementById('fx-box').hidden = !isFx;

    const amt = num(form.amount.value);
    if (!isFx) {
      form.amount_ils.value = amt || '';
    } else if (!form.amount_ils.dataset.manual) {
      const rate = num(form.fx_rate.value) || 1;
      form.amount_ils.value = amt ? round2(amt * rate) : '';
    }

    const mode = form.split_mode.value;
    document.getElementById('share-wrapper').hidden = mode === 'half';
    document.getElementById('share-label').textContent = mode === 'exact' ? 'החלק של תומר (₪)' : 'החלק של תומר (%)';

    const ils = num(form.amount_ils.value);
    let pct = 50;
    if (mode === 'percent') pct = num(form.tomer_share.value);
    else if (mode === 'exact') pct = ils > 0 ? (num(form.tomer_share.value) / ils) * 100 : 50;
    pct = Math.min(100, Math.max(0, round2(pct)));

    document.getElementById('split-preview').textContent =
      `חלוקה: תומר ${pct}% (${formatMoney((ils * pct) / 100)}) · מיטב ${round2(100 - pct)}% (${formatMoney((ils * (100 - pct)) / 100)})`;
  };

  form.addEventListener('input', syncFormUI);
  form.addEventListener('change', syncFormUI);
  syncFormUI();

  form.onsubmit = async e => {
    e.preventDefault();
    const btn = document.getElementById('save-exp-btn');
    btn.disabled = true;

    const fd = new FormData(form);
    const currency = fd.get('currency');
    const amountOrig = num(fd.get('amount'));
    const rate = currency === 'ILS' ? 1 : (num(fd.get('fx_rate')) || null);
    const amountIls = currency === 'ILS' ? amountOrig : (num(fd.get('amount_ils')) || amountOrig);

    let pct = 50;
    if (fd.get('split_mode') === 'percent') pct = num(fd.get('tomer_share'));
    else if (fd.get('split_mode') === 'exact') pct = amountIls > 0 ? (num(fd.get('tomer_share')) / amountIls) * 100 : 50;
    pct = Math.min(100, Math.max(0, round2(pct)));

    const payload = {
      space_id: editExpense ? editExpense.space_id : activeSpace.id,
      title: fd.get('title').trim(),
      category: fd.get('category'),
      paid_by: fd.get('paid_by'),
      amount_original: amountOrig,
      currency,
      fx_rate: rate,
      amount_ils: round2(amountIls),
      fx_pending: currency !== 'ILS' && fd.get('fx_pending') === 'on',
      split_tomer_pct: pct,
      expense_date: fd.get('date')
    };

    try {
      await api.saveExpense(payload, editExpense?.id || null);
      closeModal();
      showToast(editExpense ? 'ההוצאה עודכנה' : 'ההוצאה נשמרה');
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
        <input name="title" required value="${esc(editItem?.title || '')}" placeholder="${isBill ? 'למשל: ועד בית, ארנונה, חשמל' : 'למשל: להזמין טכנאי תמי 4'}">
      </label>
      <div class="form-row-2">
        <label>אחראי/ת
          <select name="assigned_to">
            <option value="tomer" ${editItem?.assigned_to === 'tomer' ? 'selected' : ''}>תומר</option>
            <option value="meitav" ${editItem?.assigned_to === 'meitav' ? 'selected' : ''}>מיטב</option>
            <option value="both" ${editItem?.assigned_to === 'both' ? 'selected' : ''}>שניהם</option>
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
        ${isBill ? `<label>סכום משוער (₪)<input name="estimated_amount_ils" type="number" step="0.01" value="${editItem?.estimated_amount_ils || ''}"></label>` : '<div></div>'}
      </div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">שמירה</button>
        <button type="button" class="btn btn-ghost" data-action="close">ביטול</button>
      </div>
    </form>
  `);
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
      default_currency: fd.get('default_currency')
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