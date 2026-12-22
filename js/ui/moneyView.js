import { state, getActiveSpace, personName } from '../state.js';
import { esc, num, round2, formatMoney, formatShortDate, calcNetTomer, getDebtSummary } from '../utils.js';

const expandedPeriodIds = new Set();

function renderExpenseRow(e, { allowDelete = true } = {}) {
  return `
    <div class="list-row expense-row paid-by-${esc(e.paid_by)}">
      <div class="row-main">
        <strong>${esc(e.title)}</strong>
        <small>
          <span class="payer-pill paid-by-${esc(e.paid_by)}">${e.paid_by === 'credit' ? '🎟️ שובר / קרדיט' : `שילם ${personName(e.paid_by)}`}</span>
          ${esc(e.category)} · ${formatShortDate(e.expense_date)}${e.paid_by === 'credit' ? ' · ללא התחשבנות' : ` · תומר ${round2(e.split_tomer_pct)}%`}
        </small>
        ${e.fx_pending ? '<span class="tag warn" style="align-self:flex-start;margin-top:3px">ממתין להמרה לש״ח</span>' : ''}
      </div>
      <div class="row-end">
        <b>${formatMoney(e.amount_ils)}</b>
        ${e.currency !== 'ILS' ? `<small class="muted">מקור: ${formatMoney(e.amount_original, e.currency)}</small>` : ''}
        <div class="mini-links">
          <button data-action="edit-expense" data-id="${e.id}">עריכה</button>
          ${allowDelete ? `<button class="del" data-action="delete-row" data-table="expenses" data-id="${e.id}">מחיקה</button>` : ''}
        </div>
      </div>
    </div>
  `;
}

export function renderMoney() {
  const space = getActiveSpace();
  if (!space) return;

  const allSpaceExpenses = state.expenses.filter(e => e.space_id === space.id);
  const openExpenses = allSpaceExpenses.filter(e => !e.period_id);
  const isArchivedTrip = !space.is_home && space.is_archived;

  const displayedExpenses = isArchivedTrip ? allSpaceExpenses : openExpenses;
  const netTomer = isArchivedTrip ? 0 : calcNetTomer(openExpenses);
  const debt = getDebtSummary(netTomer);

  const totalDisplayed = displayedExpenses.reduce((s, e) => s + num(e.amount_ils), 0);
  const creditDisplayed = displayedExpenses
    .filter(e => e.paid_by === 'credit')
    .reduce((s, e) => s + num(e.amount_ils), 0);
  const spacePeriods = state.periods.filter(p => p.space_id === space.id);

  const viewEl = document.getElementById('view-money');
  viewEl.innerHTML = `
    <div class="card hero-card">
      <div>
        <p class="eyebrow" style="color:var(--muted)">${esc(space.icon)} ${esc(space.name)} · ${isArchivedTrip ? 'טיול סגור בארכיון' : 'מאזן פתוח'}</p>
        <h2>${isArchivedTrip ? 'טיול סגור · היסטוריה שמורה' : (debt ? `${personName(debt.debtor)} חייב/ת ${formatMoney(debt.amount)} ל${personName(debt.creditor)}` : 'מאוזנים על האפס (₪0)')}</h2>
        <p class="muted">${isArchivedTrip ? 'סה״כ עלות הטיול' : 'סה״כ הוצאות פתוחות במחזור'}: ${formatMoney(totalDisplayed)}${creditDisplayed > 0 ? ` (מתוכם ${formatMoney(creditDisplayed)} בשובר/קרדיט)` : ''}</p>
      </div>
      <div class="hero-actions">
        ${isArchivedTrip ? '' : '<button class="btn btn-primary" data-action="add-expense">+ הוצאה חדשה</button>'}
        ${isArchivedTrip ? '' : '<button class="btn btn-accent" data-action="reset-period">סגירת מחזור ואיפוס</button>'}
        <button class="btn btn-ghost" data-action="export-csv">ייצוא CSV 📥</button>
      </div>
    </div>

    <div class="card">
      <h3>${isArchivedTrip ? `כל הוצאות הטיול (${displayedExpenses.length})` : `הוצאות פתוחות (${displayedExpenses.length})`}</h3>
      ${displayedExpenses.length
        ? displayedExpenses.map(e => renderExpenseRow(e, { allowDelete: !isArchivedTrip })).join('')
        : '<p class="muted">אין הוצאות פתוחות במחזור זה.</p>'}
    </div>

    ${spacePeriods.length ? `
      <div class="card" style="margin-top:16px">
        <h3>ארכיון מחזורים שנסגרו</h3>
        <div class="archive-accordion">
          ${spacePeriods.map(p => {
            const pid = String(p.id);
            const isOpen = expandedPeriodIds.has(pid);
            const periodExpenses = allSpaceExpenses.filter(e => String(e.period_id) === pid);
            const periodTotal = periodExpenses.reduce((s, e) => s + num(e.amount_ils), 0);
            const settledDate = p.settled_at ? formatShortDate(p.settled_at.slice(0, 10)) : '';

            return `
              <div class="archive-item ${isOpen ? 'is-open' : ''}">
                <button type="button" class="archive-toggle" data-period-id="${esc(pid)}" aria-expanded="${isOpen}">
                  <div class="archive-head-main">
                    <strong>${esc(p.title)}</strong>
                    <small>נסגר בתאריך ${settledDate} · ${periodExpenses.length} הוצאות · סה״כ ${formatMoney(periodTotal)}</small>
                  </div>
                  <div class="archive-head-end">
                    <span class="tag ok">${p.settled_by === 'even' ? 'מאוזן' : `נסגר ע״י ${personName(p.settled_by)} (${formatMoney(p.net_amount_ils)})`}</span>
                    <span class="archive-chevron" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                    </span>
                  </div>
                </button>
                ${isOpen ? `
                  <div class="archive-body">
                    ${periodExpenses.length
                      ? periodExpenses.map(e => renderExpenseRow(e, { allowDelete: false })).join('')
                      : '<p class="muted" style="padding:10px 4px">אין הוצאות משויכות למחזור זה.</p>'}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : ''}
  `;

  viewEl.querySelectorAll('.archive-toggle').forEach(btn => {
    btn.onclick = () => {
      const y = window.scrollY;
      const pid = btn.dataset.periodId;
      if (expandedPeriodIds.has(pid)) expandedPeriodIds.delete(pid);
      else expandedPeriodIds.add(pid);
      renderMoney();
      window.scrollTo(0, y);
    };
  });
}
