import { USER_COLOR_PALETTE, state, getActiveSpace, getHomeSpace, personName } from '../state.js';
import { esc, num, formatMoney, formatShortDate, calcNetTomer, getDebtSummary, buildReminders, todayISO } from '../utils.js';

let openColorPickerRole = null;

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
  const monthExpenses = allSpaceExpenses.filter(e => (e.expense_date || '').startsWith(currentMonth));
  const monthSpent = monthExpenses.reduce((sum, e) => sum + num(e.amount_ils), 0);

  const cardSourceExpenses = activeSpace.is_home ? monthExpenses : allSpaceExpenses;
  const paidByTomer = cardSourceExpenses.filter(e => e.paid_by === 'tomer').reduce((s, e) => s + num(e.amount_ils), 0);
  const paidByMeitav = cardSourceExpenses.filter(e => e.paid_by === 'meitav').reduce((s, e) => s + num(e.amount_ils), 0);
  const cardLabel = activeSpace.is_home ? 'החודש' : 'בטיול';

  const openTasks = state.tasksAndBills.filter(t => !t.is_done);
  const openShopCount = state.shoppingItems.filter(s => !s.is_checked).length;
  const activeTripsCount = state.spaces.filter(s => !s.is_home && !s.is_archived).length;
  const reminders = buildReminders();

  const balanceHeadline = debt
    ? `${personName(debt.debtor)} צריך/ה להעביר ${formatMoney(debt.amount)} ל${personName(debt.creditor)}`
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
      <div class="stat-box"><span>הוצאות החודש במרחב</span><strong>${formatMoney(monthSpent)}</strong><small>${openExpenses.length} הוצאות פתוחות</small></div>
      <div class="stat-box"><span>ברשימת הקניות</span><strong>${openShopCount}</strong><small>פריטים לקנות בסופר</small></div>
      <div class="stat-box"><span>משימות וחשבונות</span><strong>${openTasks.length}</strong><small>ממתינים לביצוע</small></div>
      <div class="stat-box"><span>מרחבי טיולים</span><strong>${activeTripsCount}</strong><small>${home ? 'הבית + טיולים' : ''}</small></div>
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
          ? openExpenses.slice(0, 4).map(e => `
              <div class="list-row expense-row paid-by-${esc(e.paid_by)}">
                <div class="row-main">
                  <strong>${esc(e.title)}</strong>
                  <small><span class="payer-pill paid-by-${esc(e.paid_by)}">${personName(e.paid_by)}</span> · ${esc(e.category)} · ${formatShortDate(e.expense_date)}</small>
                </div>
                <div class="row-end">
                  <b>${formatMoney(e.amount_ils)}</b>
                  <div class="mini-links"><button data-action="edit-expense" data-id="${e.id}">עריכה</button></div>
                </div>
              </div>
            `).join('')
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
}