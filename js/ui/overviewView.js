import { USER_COLOR_PALETTE, state, getActiveSpace, getHomeSpace, personName, getMyExpenseShare } from '../state.js';
import { esc, num, round2, formatMoney, formatShortDate, calcNetTomer, getDebtSummary, buildReminders, todayISO } from '../utils.js';

let openColorPickerRole = null;
let selectedCategoryMonth = null; // פורמט YYYY-MM

function shiftMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
}

function calcPaidByRole(expenses, role) {
  return round2(expenses.reduce((s, e) => {
    if (e.paid_by === role) return s + num(e.amount_ils);
    if (e.paid_by === 'both') return s + getMyExpenseShare(e, role).myShare;
    return s;
  }, 0));
}

function renderPolaroidCard(role, netTomer, paidTotal, label) {
  const personalBalance = role === 'tomer' ? netTomer : -netTomer;
  const mood = personalBalance > 0.5 ? 'happy' : personalBalance < -0.5 ? 'sad' : 'even';
  const emoji = mood === 'happy' ? '😎' : mood === 'sad' ? '😅' : '🤝';
  const caption = `${label}: ${formatMoney(paidTotal)}`;

  const photoUrl = state.avatars[role];
  const initial = role === 'tomer' ? 'ת' : 'מ';
  const currentHex = (state.userColors[role] || '').toLowerCase();
  const isPickerOpen = openColorPickerRole === role;

  return `
    <article class="polaroid ${role === 'tomer' ? 'left' : 'right'} ${mood}" data-role="${role}">
      <div class="washi-tape"></div>
      <div class="polaroid-frame" style="${photoUrl ? `background-image:url('${photoUrl}')` : ''}">
        ${photoUrl ? '' : initial}
        <span class="mood-badge" aria-hidden="true">${emoji}</span>
      </div>
      <div class="polaroid-name">${personName(role)}</div>
      <div class="polaroid-handwriting">${caption}</div>
      <div class="polaroid-actions">
        <button type="button" class="photo-upload-link" data-action="upload-photo" data-id="${role}">
          📸 תמונה
        </button>
        <span class="polaroid-sep" aria-hidden="true">·</span>
        <button type="button" class="photo-upload-link color-toggle-btn" data-role="${role}" aria-expanded="${isPickerOpen}">
          🎨 צבע
        </button>
      </div>
      ${isPickerOpen ? `
        <div class="color-picker-row" role="group" aria-label="בחירת צבע אישי ל${personName(role)}">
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
      ` : ''}
    </article>
  `;
}

export function renderOverview() {
  const activeSpace = getActiveSpace();
  const home = getHomeSpace();
  if (!activeSpace) return;

  const allSpaceExpenses = state.expenses.filter(e => e.space_id === activeSpace.id);
  const openExpenses = allSpaceExpenses.filter(e => !e.period_id);
  const netTomer = calcNetTomer(openExpenses);
  const debt = getDebtSummary(netTomer);

  const currentMonth = todayISO().slice(0, 7);
  if (!selectedCategoryMonth) selectedCategoryMonth = currentMonth;

  const latestExpenseMonth = allSpaceExpenses
    .map(e => (e.expense_date || '').slice(0, 7))
    .filter(Boolean)
    .sort()
    .pop();
  const maxMonth = latestExpenseMonth && latestExpenseMonth > currentMonth ? latestExpenseMonth : currentMonth;
  if (selectedCategoryMonth > maxMonth) selectedCategoryMonth = maxMonth;

  const monthExpenses = allSpaceExpenses.filter(e => (e.expense_date || '').startsWith(currentMonth));
  const monthSpent = monthExpenses.reduce((sum, e) => sum + num(e.amount_ils), 0);
  const monthCredit = monthExpenses
    .filter(e => e.paid_by === 'credit')
    .reduce((sum, e) => sum + num(e.amount_ils), 0);

  const cardSourceExpenses = activeSpace.is_home ? monthExpenses : allSpaceExpenses;
  const paidByTomer = calcPaidByRole(cardSourceExpenses, 'tomer');
  const paidByMeitav = calcPaidByRole(cardSourceExpenses, 'meitav');
  const cardLabel = activeSpace.is_home ? 'החודש' : 'בטיול';

  const catSourceExpenses = activeSpace.is_home
    ? allSpaceExpenses.filter(e => (e.expense_date || '').startsWith(selectedCategoryMonth))
    : allSpaceExpenses;
  const catTotal = catSourceExpenses.reduce((s, e) => s + num(e.amount_ils), 0);
  const catSums = new Map();
  catSourceExpenses.forEach(e => {
    const cat = e.category || 'אחר';
    catSums.set(cat, (catSums.get(cat) || 0) + num(e.amount_ils));
  });
  const byCat = Array.from(catSums.entries())
    .map(([cat, sum]) => ({ cat, sum }))
    .filter(x => x.sum > 0)
    .sort((a, b) => b.sum - a.sum);
  const canGoNext = selectedCategoryMonth < maxMonth;

  const openTasks = state.tasksAndBills.filter(t => !t.is_done);
  const openShopCount = state.shoppingItems.filter(s => !s.is_checked).length;
  const activeTripsCount = state.spaces.filter(s => !s.is_home && !s.is_archived).length;
  const reminders = buildReminders();

  const balanceHeadline = debt
    ? `${personName(debt.debtor)} צריך להעביר ${formatMoney(debt.amount)} ל${personName(debt.creditor)}`
    : 'אתם מאוזנים לגמרי! אין חוב פתוח.';

  const viewEl = document.getElementById('view-overview');
  viewEl.innerHTML = `
    <div class="polaroids-stage">
      ${renderPolaroidCard('tomer', netTomer, paidByTomer, cardLabel)}
      ${renderPolaroidCard('meitav', netTomer, paidByMeitav, cardLabel)}
    </div>

    <div class="card hero-card">
      <div>
        <p class="eyebrow" style="color:var(--muted)">מרחב פעיל: ${esc(activeSpace.icon)} ${esc(activeSpace.name)}</p>
        <h2>${esc(balanceHeadline)}</h2>
      </div>
      <div class="hero-actions">
        <button class="btn btn-primary" data-action="add-expense">+ הוצאה חדשה</button>
        ${debt ? '<button class="btn btn-accent" data-action="reset-period">החלפת כספים ואיפוס</button>' : ''}
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-box"><span>הוצאות החודש במרחב</span><strong>${formatMoney(monthSpent)}</strong><small>${monthCredit > 0 ? `כולל ${formatMoney(monthCredit)} בשובר/קרדיט` : `${openExpenses.length} הוצאות פתוחות`}</small></div>
      <div class="stat-box"><span>ברשימת הקניות</span><strong>${openShopCount}</strong><small>פריטים לקנות בסופר</small></div>
      <div class="stat-box"><span>משימות וחשבונות</span><strong>${openTasks.length}</strong><small>ממתינים לביצוע</small></div>
      <div class="stat-box"><span>מרחבי טיולים</span><strong>${activeTripsCount}</strong><small>${home ? 'הבית + טיולים' : ''}</small></div>
    </div>

    <div class="card" style="margin-bottom:16px">
      <div class="cat-card-head">
        <div>
          <h3 style="margin-bottom:2px">התפלגות לפי קטגוריות</h3>
          <small class="muted">
            ${activeSpace.is_home ? formatMonthLabel(selectedCategoryMonth) : 'סה״כ בטיול'} · ${formatMoney(catTotal)} (${catSourceExpenses.length} הוצאות)
          </small>
        </div>
        ${activeSpace.is_home ? `
          <div class="month-nav" role="group" aria-label="מעבר בין חודשים">
            <button type="button" class="month-nav-btn" id="cat-month-prev" aria-label="חודש קודם" title="חודש קודם">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>
            </button>
            <button type="button" class="month-nav-label" id="cat-month-reset" title="חזרה לחודש הנוכחי">${formatMonthLabel(selectedCategoryMonth)}</button>
            <button type="button" class="month-nav-btn" id="cat-month-next" aria-label="חודש הבא" title="חודש הבא" ${canGoNext ? '' : 'disabled'}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 6 9 12 15 18"/></svg>
            </button>
          </div>
        ` : ''}
      </div>

      ${byCat.length
        ? byCat.map(x => {
            const rawPct = catTotal > 0 ? (x.sum / catTotal) * 100 : 0;
            const pctLabel = rawPct > 0 && rawPct < 1 ? '<1%' : `${Math.round(rawPct)}%`;
            return `
              <button
                type="button"
                class="cat-bar cat-bar-btn"
                data-action="view-category"
                data-id="${esc(x.cat)}"
                data-month="${activeSpace.is_home ? esc(selectedCategoryMonth) : ''}"
                aria-label="פירוט הוצאות בקטגוריית ${esc(x.cat)}"
              >
                <span class="cat-name">${esc(x.cat)}</span>
                <div class="cat-track"><i style="width:${rawPct.toFixed(1)}%"></i></div>
                <div class="cat-bar-end">
                  <div class="cat-val">
                    <b>${formatMoney(x.sum)}</b>
                    <small class="cat-pct">${pctLabel}</small>
                  </div>
                  <span class="cat-bar-chevron" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                  </span>
                </div>
              </button>
            `;
          }).join('')
        : `<p class="muted" style="margin-top:8px">אין הוצאות רשומות ${activeSpace.is_home ? `ב${formatMonthLabel(selectedCategoryMonth)}` : 'במרחב זה'}.</p>`}
    </div>

    <div class="cols-2">
      <div class="card">
        <h3>מה דורש תשומת לב</h3>
        ${reminders.length
          ? reminders.slice(0, 5).map(r => `<button class="alert-row ${r.tone}" data-action="tab" data-id="${r.tab}">${esc(r.text)}</button>`).join('')
          : '<p class="muted">הכל רגוע ומסודר בבית.</p>'}
      </div>

      <div class="card">
        <h3>הוצאות אחרונות במרחב</h3>
        ${openExpenses.length
          ? openExpenses.slice(0, 4).map(e => {
              const { myShare, isSplit } = getMyExpenseShare(e);
              const payerText = e.paid_by === 'credit'
                ? '🎟️ שובר / קרדיט'
                : e.paid_by === 'both'
                  ? '🤝 שנינו (מקוזז)'
                  : personName(e.paid_by);
              return `
                <div class="list-row expense-row paid-by-${esc(e.paid_by)}">
                  <div class="row-main">
                    <strong>${esc(e.title)}</strong>
                    <small><span class="payer-pill paid-by-${esc(e.paid_by)}">${payerText}</span> · ${esc(e.category)} · ${formatShortDate(e.expense_date)}</small>
                  </div>
                  <div class="row-end">
                    <b class="expense-my-share ${myShare <= 0.005 ? 'is-zero' : ''}">${formatMoney(myShare)}</b>
                    ${isSplit ? `<small class="expense-total-sub">מתוך ${formatMoney(e.amount_ils)}</small>` : ''}
                    <div class="mini-links"><button data-action="edit-expense" data-id="${e.id}">עריכה</button></div>
                  </div>
                </div>
              `;
            }).join('')
          : '<p class="muted">עדיין לא הוזנו הוצאות במרחב זה.</p>'}
      </div>
    </div>
  `;

  viewEl.querySelectorAll('.color-toggle-btn').forEach(btn => {
    btn.onclick = () => {
      const r = btn.dataset.role;
      openColorPickerRole = openColorPickerRole === r ? null : r;
      renderOverview();
    };
  });

  viewEl.querySelectorAll('.color-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      openColorPickerRole = null;
    });
  });

  const prevBtn = document.getElementById('cat-month-prev');
  if (prevBtn) {
    prevBtn.onclick = () => {
      selectedCategoryMonth = shiftMonth(selectedCategoryMonth, -1);
      renderOverview();
    };
  }

  const nextBtn = document.getElementById('cat-month-next');
  if (nextBtn) {
    nextBtn.onclick = () => {
      if (selectedCategoryMonth < maxMonth) {
        selectedCategoryMonth = shiftMonth(selectedCategoryMonth, 1);
        renderOverview();
      }
    };
  }

  const resetBtn = document.getElementById('cat-month-reset');
  if (resetBtn) {
    resetBtn.onclick = () => {
      if (selectedCategoryMonth !== currentMonth) {
        selectedCategoryMonth = currentMonth;
        renderOverview();
      }
    };
  }
}
