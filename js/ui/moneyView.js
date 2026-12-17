import { EXPENSE_CATEGORIES } from '../config.js';
import { state, getActiveSpace, personName } from '../state.js';
import { esc, num, round2, formatMoney, formatShortDate, calcNetTomer, getDebtSummary } from '../utils.js';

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
  const byCat = EXPENSE_CATEGORIES.map(cat => ({
    cat,
    sum: displayedExpenses.filter(e => e.category === cat).reduce((s, e) => s + num(e.amount_ils), 0)
  })).filter(x => x.sum > 0).sort((a, b) => b.sum - a.sum);
  const maxCat = byCat[0]?.sum || 1;

  const spacePeriods = state.periods.filter(p => p.space_id === space.id);

  document.getElementById('view-money').innerHTML = `
    <div class="card hero-card">
      <div>
        <p class="eyebrow" style="color:var(--muted)">${esc(space.icon)} ${esc(space.name)} · ${isArchivedTrip ? 'טיול סגור בארכיון' : 'מאזן פתוח'}</p>
        <h2>${isArchivedTrip ? 'טיול סגור · היסטוריה שמורה' : (debt ? `${personName(debt.debtor)} חייב/ת ${formatMoney(debt.amount)} ל${personName(debt.creditor)}` : 'מאוזנים על האפס (₪0)')}</h2>
        <p class="muted">${isArchivedTrip ? 'סה״כ עלות הטיול' : 'סה״כ הוצאות פתוחות במחזור'}: ${formatMoney(totalDisplayed)}</p>
      </div>
      <div class="hero-actions">
        ${isArchivedTrip ? '' : '<button class="btn btn-primary" data-action="add-expense">+ הוצאה חדשה</button>'}
        ${isArchivedTrip ? '' : '<button class="btn btn-accent" data-action="reset-period">סגירת מחזור ואיפוס</button>'}
        <button class="btn btn-ghost" data-action="export-csv">ייצוא CSV 📥</button>
      </div>
    </div>

    <div class="cols-2">
      <div class="card">
        <h3>התפלגות לפי קטגוריות</h3>
        ${byCat.length
          ? byCat.map(x => `
              <div class="cat-bar">
                <span>${esc(x.cat)}</span>
                <div class="cat-track"><i style="width:${((x.sum / maxCat) * 100).toFixed(1)}%"></i></div>
                <b>${formatMoney(x.sum)}</b>
              </div>
            `).join('')
          : '<p class="muted">אין נתונים להצגה עדיין.</p>'}
      </div>

      <div class="card">
        <h3>${isArchivedTrip ? `כל הוצאות הטיול (${displayedExpenses.length})` : `הוצאות פתוחות (${displayedExpenses.length})`}</h3>
        ${displayedExpenses.length
          ? displayedExpenses.map(e => `
              <div class="list-row expense-row paid-by-${esc(e.paid_by)}">
                <div class="row-main">
                  <strong>${esc(e.title)}</strong>
                  <small>
                    <span class="payer-pill paid-by-${esc(e.paid_by)}">שילם/ה ${personName(e.paid_by)}</span>
                    ${esc(e.category)} · ${formatShortDate(e.expense_date)} · תומר ${round2(e.split_tomer_pct)}%
                  </small>
                  ${e.fx_pending ? '<span class="tag warn" style="align-self:flex-start;margin-top:3px">ממתין להמרה לש״ח</span>' : ''}
                </div>
                <div class="row-end">
                  <b>${formatMoney(e.amount_ils)}</b>
                  ${e.currency !== 'ILS' ? `<small class="muted">מקור: ${formatMoney(e.amount_original, e.currency)}</small>` : ''}
                  <div class="mini-links">
                    <button data-action="edit-expense" data-id="${e.id}">עריכה</button>
                    <button class="del" data-action="delete-row" data-table="expenses" data-id="${e.id}">מחיקה</button>
                  </div>
                </div>
              </div>
            `).join('')
          : '<p class="muted">אין הוצאות פתוחות במחזור זה.</p>'}
      </div>
    </div>

    ${spacePeriods.length ? `
      <div class="card" style="margin-top:16px">
        <h3>ארכיון מחזורים שנסגרו (היסטוריה שמורה)</h3>
        ${spacePeriods.map(p => {
          const count = allSpaceExpenses.filter(e => e.period_id === p.id).length;
          return `
            <div class="list-row">
              <div class="row-main">
                <strong>${esc(p.title)}</strong>
                <small>נסגר בתאריך ${formatShortDate(p.settled_at.slice(0, 10))} · ${count} הוצאות בארכיון</small>
              </div>
              <div class="row-end">
                <span class="tag ok">${p.settled_by === 'even' ? 'מאוזן' : `נסגר ע״י ${personName(p.settled_by)} (${formatMoney(p.net_amount_ils)})`}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : ''}
  `;
}