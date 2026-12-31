import { state, getActiveSpace, personName, getAllUsedCategories, getMyExpenseShare } from '../state.js';
import { esc, num, formatMoney, formatShortDate, calcNetTomer, getDebtSummary } from '../utils.js';

const expandedPeriodIds = new Set();

const CHEVRON_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';

let lastSpaceId = null;
let isFilterPanelOpen = false;
let isOpenExpensesCollapsed = false;
let searchQuery = '';
let filterCategory = 'all';
let filterPayer = 'all'; // 'all' | 'tomer' | 'meitav' | 'both' | 'credit'

function renderExpenseRow(e, { allowDelete = true } = {}) {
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
  const pendingBadge = e._pendingSync
    ? ' <span class="tag soon">⏳ ממתין לסנכרון</span>'
    : '';
  const actionsHtml = e._pendingSync
    ? `
        <div class="mini-links">
          <button class="del" data-action="delete-row" data-table="expenses" data-id="${e.id}">ביטול</button>
        </div>
      `
    : `
        <div class="mini-links">
          <button data-action="edit-expense" data-id="${e.id}">עריכה</button>
          ${allowDelete ? `<button class="del" data-action="delete-row" data-table="expenses" data-id="${e.id}">מחיקה</button>` : ''}
        </div>
      `;


  return `
    <div class="list-row expense-row paid-by-${esc(e.paid_by)}${e._pendingSync ? ' is-pending-sync' : ''}">
      <div class="row-main">
        <strong>${esc(e.title)}${pendingBadge}</strong>
        <small>
          <span class="payer-pill paid-by-${esc(e.paid_by)}">${payerText}</span>
          ${esc(e.category)} · ${formatShortDate(e.expense_date)} · ${splitLabel}
        </small>
        ${e.fx_pending ? '<span class="tag warn" style="align-self:flex-start;margin-top:3px">ממתין להמרה לש״ח</span>' : ''}
      </div>
      <div class="row-end">
        <b class="expense-my-share ${myShare <= 0.005 ? 'is-zero' : ''}">${formatMoney(myShare)}</b>
        ${isSplit
          ? `<small class="expense-total-sub">מתוך ${formatMoney(e.amount_ils)}${origPart}</small>`
          : (e.currency !== 'ILS' ? `<small class="expense-total-sub">מקור: ${formatMoney(e.amount_original, e.currency)}</small>` : '')}
        ${actionsHtml}
      </div>
    </div>
  `;
}


function matchesExpense(e) {
  if (filterPayer !== 'all' && e.paid_by !== filterPayer) return false;
  if (filterCategory !== 'all' && e.category !== filterCategory) return false;

  const q = searchQuery.trim().toLowerCase();
  if (!q) return true;

  const payerLabel = personName(e.paid_by).toLowerCase();
  const creditAliases = e.paid_by === 'credit' ? ' שובר קרדיט ביימי buyme מתנה' : '';
  const bothAliases = e.paid_by === 'both' ? ' שנינו מקוזז משותף הוראת קבע' : '';
  const { myShare } = getMyExpenseShare(e);
  const haystack = `${e.title || ''} ${e.category || ''} ${payerLabel}${creditAliases}${bothAliases} ${e.amount_ils ?? ''} ${myShare} ${formatShortDate(e.expense_date)}`.toLowerCase();
  return haystack.includes(q);
}

export function renderMoney() {
  const space = getActiveSpace();
  if (!space) return;

  // איפוס חיפוש, פילטרים ומצב קיפול כשעוברים בין מרחבים (הבית / טיול)
  if (lastSpaceId !== space.id) {
    lastSpaceId = space.id;
    isFilterPanelOpen = false;
    isOpenExpensesCollapsed = false;
    searchQuery = '';
    filterCategory = 'all';
    filterPayer = 'all';
  }

  const allSpaceExpenses = state.expenses.filter(e => e.space_id === space.id);
  const openExpenses = allSpaceExpenses.filter(e => !e.period_id);
  const isArchivedTrip = !space.is_home && space.is_archived;

  const spaceCategories = getAllUsedCategories(space, allSpaceExpenses);
  if (filterCategory !== 'all' && !spaceCategories.some(c => c.name === filterCategory)) {
    filterCategory = 'all';
  }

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
        <h2>${isArchivedTrip ? 'טיול סגור · היסטוריה שמורה' : (debt ? `${personName(debt.debtor)} חייב ${formatMoney(debt.amount)} ל${personName(debt.creditor)}` : 'מאוזנים על האפס (₪0)')}</h2>
        <p class="muted">${isArchivedTrip ? 'סה״כ עלות הטיול' : 'סה״כ הוצאות פתוחות במחזור'}: ${formatMoney(totalDisplayed)}${creditDisplayed > 0 ? ` (מתוכם ${formatMoney(creditDisplayed)} בשובר/קרדיט)` : ''}</p>
      </div>
      <div class="hero-actions">
        ${isArchivedTrip ? '' : '<button class="btn btn-primary" data-action="add-expense">+ הוצאה חדשה</button>'}
        ${isArchivedTrip ? '' : '<button class="btn btn-accent" data-action="reset-period">סגירת מחזור ואיפוס</button>'}
        <button class="btn btn-ghost" data-action="export-csv">ייצוא CSV 📥</button>
        ${allSpaceExpenses.length ? `
          <button
            type="button"
            class="btn btn-ghost money-filter-toggle ${isFilterPanelOpen ? 'is-open' : ''}"
            id="money-filter-toggle"
            aria-expanded="${isFilterPanelOpen}"
            aria-controls="money-filter-card"
          >🔍 חיפוש וסינון</button>
        ` : ''}
      </div>
    </div>

    ${allSpaceExpenses.length ? `
      <div class="card money-filter-card" id="money-filter-card" ${isFilterPanelOpen ? '' : 'hidden'}>
        <div class="money-search-wrap">
          <span class="money-search-icon" aria-hidden="true">🔍</span>
          <input
            type="text"
            id="money-search-input"
            class="money-search-input"
            enterkeyhint="search"
            autocomplete="off"
            value="${esc(searchQuery)}"
            placeholder="חיפוש לפי תיאור, קטגוריה, משלם או סכום..."
            aria-label="חיפוש הוצאות"
          >
          <button type="button" id="money-search-clear" class="money-search-clear" aria-label="ניקוי חיפוש" ${searchQuery ? '' : 'hidden'}>✕</button>
        </div>

        <div class="money-filter-controls">
          <div class="money-payer-pills" id="money-payer-pills" role="group" aria-label="סינון לפי משלם">
            <button type="button" class="money-pill ${filterPayer === 'all' ? 'on' : ''}" data-payer="all">הכל</button>
            <button type="button" class="money-pill role-tomer ${filterPayer === 'tomer' ? 'on' : ''}" data-payer="tomer">תומר</button>
            <button type="button" class="money-pill role-meitav ${filterPayer === 'meitav' ? 'on' : ''}" data-payer="meitav">מיטב</button>
            <button type="button" class="money-pill role-both ${filterPayer === 'both' ? 'on' : ''}" data-payer="both">🤝 מקוזז</button>
            <button type="button" class="money-pill role-credit ${filterPayer === 'credit' ? 'on' : ''}" data-payer="credit">🎟️ שובר</button>
          </div>

          <select id="money-cat-filter" class="money-cat-select" aria-label="סינון לפי קטגוריה">
            <option value="all" ${filterCategory === 'all' ? 'selected' : ''}>כל הקטגוריות</option>
            ${spaceCategories.map(c => `<option value="${esc(c.name)}" ${filterCategory === c.name ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('')}
          </select>
        </div>

        <div id="money-filter-summary" class="money-filter-summary" hidden></div>
      </div>
    ` : ''}

    <div class="card money-open-card ${isOpenExpensesCollapsed ? 'is-collapsed' : ''}" id="money-open-card">
      <button
        type="button"
        class="money-open-toggle"
        id="money-open-toggle"
        aria-expanded="${!isOpenExpensesCollapsed}"
        aria-controls="money-expenses-list"
      >
        <div class="money-open-head-main">
          <span class="money-open-title">
            <span id="money-list-heading"></span>
            <span class="money-open-chevron" aria-hidden="true">${CHEVRON_SVG}</span>
          </span>
          <small id="money-list-sub" class="muted"></small>
        </div>
        <span id="money-list-count" class="money-open-count"></span>
      </button>
      <div id="money-expenses-list" class="money-open-body" ${isOpenExpensesCollapsed ? 'hidden' : ''}></div>
    </div>

    <div id="money-archive-wrap"></div>
  `;

  const filterToggleBtn = document.getElementById('money-filter-toggle');
  const filterCard = document.getElementById('money-filter-card');
  const searchInput = document.getElementById('money-search-input');
  const searchClear = document.getElementById('money-search-clear');
  const payerPills = document.getElementById('money-payer-pills');
  const catSelect = document.getElementById('money-cat-filter');
  const summaryEl = document.getElementById('money-filter-summary');

  const openCardEl = document.getElementById('money-open-card');
  const openToggleBtn = document.getElementById('money-open-toggle');
  const headingEl = document.getElementById('money-list-heading');
  const subEl = document.getElementById('money-list-sub');
  const countEl = document.getElementById('money-list-count');
  const listEl = document.getElementById('money-expenses-list');
  const archiveWrap = document.getElementById('money-archive-wrap');

  const syncOpenCardCollapse = () => {
    if (!openCardEl || !openToggleBtn || !listEl) return;
    openCardEl.classList.toggle('is-collapsed', isOpenExpensesCollapsed);
    openToggleBtn.setAttribute('aria-expanded', String(!isOpenExpensesCollapsed));
    listEl.hidden = isOpenExpensesCollapsed;
  };

  const syncToggleBtnState = hasFilter => {
    if (!filterToggleBtn) return;
    filterToggleBtn.classList.toggle('is-open', isFilterPanelOpen);
    filterToggleBtn.classList.toggle('has-filter', hasFilter);
    filterToggleBtn.setAttribute('aria-expanded', String(isFilterPanelOpen));
    filterToggleBtn.textContent = hasFilter ? '🔍 סינון פעיל' : '🔍 חיפוש וסינון';
  };

  const updateFilteredLists = () => {
    const hasFilter = Boolean(searchQuery.trim() || filterCategory !== 'all' || filterPayer !== 'all');
    syncToggleBtnState(hasFilter);
    syncOpenCardCollapse();

    const filteredDisplayed = hasFilter ? displayedExpenses.filter(matchesExpense) : displayedExpenses;
    const shownSum = filteredDisplayed.reduce((s, e) => s + num(e.amount_ils), 0);

    const baseTitle = isArchivedTrip ? 'כל הוצאות הטיול' : 'הוצאות פתוחות';
    headingEl.textContent = baseTitle;
    countEl.textContent = hasFilter
      ? `${filteredDisplayed.length} / ${displayedExpenses.length}`
      : String(displayedExpenses.length);
    subEl.textContent = filteredDisplayed.length
      ? `סה״כ ${formatMoney(shownSum)}`
      : (hasFilter && displayedExpenses.length ? 'אין תוצאות תואמות במחזור הפתוח' : 'אין הוצאות במחזור זה');

    if (filteredDisplayed.length) {
      listEl.innerHTML = filteredDisplayed.map(e => renderExpenseRow(e, { allowDelete: !isArchivedTrip })).join('');
    } else if (hasFilter && displayedExpenses.length) {
      listEl.innerHTML = '<p class="muted">לא נמצאו הוצאות פתוחות שתואמות לסינון.</p>';
    } else {
      listEl.innerHTML = '<p class="muted">אין הוצאות פתוחות במחזור זה.</p>';
    }

    let matchedArchiveCount = 0;
    let matchedArchiveTotal = 0;

    if (spacePeriods.length) {
      const periodsData = spacePeriods.map(p => {
        const pid = String(p.id);
        const allPeriodExpenses = allSpaceExpenses.filter(e => String(e.period_id) === pid);
        const visibleExpenses = hasFilter ? allPeriodExpenses.filter(matchesExpense) : allPeriodExpenses;
        if (hasFilter) {
          matchedArchiveCount += visibleExpenses.length;
          matchedArchiveTotal += visibleExpenses.reduce((s, e) => s + num(e.amount_ils), 0);
        }
        return { p, pid, allPeriodExpenses, visibleExpenses };
      });

      const shownPeriods = hasFilter ? periodsData.filter(x => x.visibleExpenses.length > 0) : periodsData;

      archiveWrap.innerHTML = `
        <div class="card" style="margin-top:16px">
          <h3>ארכיון מחזורים שנסגרו${hasFilter && matchedArchiveCount > 0 ? ` (${matchedArchiveCount} תואמות)` : ''}</h3>
          ${shownPeriods.length ? `
            <div class="archive-accordion">
              ${shownPeriods.map(({ p, pid, allPeriodExpenses, visibleExpenses }) => {
                const isOpen = hasFilter ? true : expandedPeriodIds.has(pid);
                const periodTotal = visibleExpenses.reduce((s, e) => s + num(e.amount_ils), 0);
                const settledDate = p.settled_at ? formatShortDate(p.settled_at.slice(0, 10)) : '';
                const countText = hasFilter
                  ? `${visibleExpenses.length} מתוך ${allPeriodExpenses.length} הוצאות`
                  : `${allPeriodExpenses.length} הוצאות`;

                return `
                  <div class="archive-item ${isOpen ? 'is-open' : ''}">
                    <button type="button" class="archive-toggle" data-period-id="${esc(pid)}" aria-expanded="${isOpen}">
                      <div class="archive-head-main">
                        <strong>${esc(p.title)}</strong>
                        <small>נסגר בתאריך ${settledDate} · ${countText} · סה״כ ${formatMoney(periodTotal)}</small>
                      </div>
                      <div class="archive-head-end">
                        <span class="tag ok">${p.settled_by === 'even' ? 'מאוזן' : `נסגר ע״י ${personName(p.settled_by)} (${formatMoney(p.net_amount_ils)})`}</span>
                        <span class="archive-chevron" aria-hidden="true">${CHEVRON_SVG}</span>
                      </div>
                    </button>
                    ${isOpen ? `
                      <div class="archive-body">
                        ${visibleExpenses.length
                          ? visibleExpenses.map(e => renderExpenseRow(e, { allowDelete: false })).join('')
                          : '<p class="muted" style="padding:10px 4px">אין הוצאות משויכות למחזור זה.</p>'}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          ` : '<p class="muted">לא נמצאו הוצאות תואמות במחזורים הסגורים.</p>'}
        </div>
      `;

      archiveWrap.querySelectorAll('.archive-toggle').forEach(btn => {
        btn.onclick = () => {
          if (hasFilter) return;
          const y = window.scrollY;
          const pid = btn.dataset.periodId;
          if (expandedPeriodIds.has(pid)) expandedPeriodIds.delete(pid);
          else expandedPeriodIds.add(pid);
          updateFilteredLists();
          window.scrollTo(0, y);
        };
      });
    } else {
      archiveWrap.innerHTML = '';
    }

    if (summaryEl) {
      if (!hasFilter) {
        summaryEl.hidden = true;
      } else {
        const totalMatchedCount = filteredDisplayed.length + matchedArchiveCount;
        const totalMatchedSum = shownSum + matchedArchiveTotal;
        const countLabel = totalMatchedCount === 1 ? 'הוצאה אחת' : `${totalMatchedCount} הוצאות`;
        summaryEl.hidden = false;
        summaryEl.innerHTML = `
          <span>נמצאו <strong>${countLabel}</strong> · סה״כ <strong>${formatMoney(totalMatchedSum)}</strong></span>
          <button type="button" class="money-filter-reset" id="money-filter-reset">נקה סינון ✕</button>
        `;
        document.getElementById('money-filter-reset').onclick = () => {
          searchQuery = '';
          filterCategory = 'all';
          filterPayer = 'all';
          if (searchInput) searchInput.value = '';
          if (searchClear) searchClear.hidden = true;
          if (catSelect) catSelect.value = 'all';
          payerPills?.querySelectorAll('.money-pill').forEach(b => b.classList.toggle('on', b.dataset.payer === 'all'));
          updateFilteredLists();
        };
      }
    }
  };

  if (openToggleBtn) {
    openToggleBtn.onclick = () => {
      const y = window.scrollY;
      isOpenExpensesCollapsed = !isOpenExpensesCollapsed;
      syncOpenCardCollapse();
      window.scrollTo(0, y);
    };
  }

  if (filterToggleBtn && filterCard) {
    filterToggleBtn.onclick = () => {
      isFilterPanelOpen = !isFilterPanelOpen;
      filterCard.hidden = !isFilterPanelOpen;
      const hasFilter = Boolean(searchQuery.trim() || filterCategory !== 'all' || filterPayer !== 'all');
      syncToggleBtnState(hasFilter);
    };
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      if (searchClear) searchClear.hidden = !searchQuery;
      if (searchQuery.trim()) isOpenExpensesCollapsed = false;
      updateFilteredLists();
    });
    searchInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        searchInput.blur();
      }
    });
  }

  if (searchClear) {
    searchClear.onclick = () => {
      searchQuery = '';
      searchInput.value = '';
      searchClear.hidden = true;
      updateFilteredLists();
      searchInput.focus();
    };
  }

  if (payerPills) {
    payerPills.querySelectorAll('.money-pill').forEach(btn => {
      btn.onclick = () => {
        filterPayer = btn.dataset.payer;
        payerPills.querySelectorAll('.money-pill').forEach(b => b.classList.toggle('on', b === btn));
        if (filterPayer !== 'all') isOpenExpensesCollapsed = false;
        updateFilteredLists();
      };
    });
  }

  if (catSelect) {
    catSelect.onchange = () => {
      filterCategory = catSelect.value;
      if (filterCategory !== 'all') isOpenExpensesCollapsed = false;
      updateFilteredLists();
    };
  }

  updateFilteredLists();
}
