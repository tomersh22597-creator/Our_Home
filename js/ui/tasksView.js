import { state, personName } from '../state.js';
import { esc, formatMoney, formatShortDate, dayDiff, todayISO } from '../utils.js';

const REC_LABELS = {
  none: 'חד-פעמי',
  weekly: 'כל שבוע',
  monthly: 'כל חודש',
  bimonthly: 'דו-חודשי'
};

const collapsedSections = new Set(); // 'bills' | 'tasks'
let isDoneDrawerOpen = false;

const CHEVRON_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';

function renderSingleAvatar(role, sizeClass = '') {
  const url = state.avatars?.[role];
  const initial = role === 'tomer' ? 'ת' : 'מ';
  return `<span class="task-avatar ${sizeClass} role-${role}" title="${esc(personName(role))}" style="${url ? `background-image:url('${url}')` : ''}">${url ? '' : initial}</span>`;
}

function renderAssigneeAvatar(assignedTo) {
  if (assignedTo === 'both') {
    return `
      <span class="task-avatar-stack" title="שנינו" aria-label="שנינו">
        ${renderSingleAvatar('tomer', 'sm')}
        ${renderSingleAvatar('meitav', 'sm')}
      </span>
    `;
  }
  return renderSingleAvatar(assignedTo);
}

export function renderTasks() {
  const today = todayISO();
  const bills = state.tasksAndBills.filter(i => i.item_type === 'bill' && !i.is_done);
  const allFilteredTasks = state.tasksAndBills.filter(i =>
    i.item_type === 'task' &&
    (state.taskFilter === 'all' || i.assigned_to === state.taskFilter || i.assigned_to === 'both')
  );
  const openTasks = allFilteredTasks.filter(t => !t.is_done);
  const doneTasks = allFilteredTasks.filter(t => t.is_done);

  const hasOverdueBill = bills.some(b => b.due_date && dayDiff(b.due_date, today) < 0);
  const isBillsCollapsed = collapsedSections.has('bills');
  const isTasksCollapsed = collapsedSections.has('tasks');

  const renderTaskRow = t => {
    const diff = t.due_date ? dayDiff(t.due_date, today) : null;
    const isOverdue = !t.is_done && diff !== null && diff < 0;
    const metaParts = [];
    if (t.due_date) metaParts.push(formatShortDate(t.due_date));
    if (t.recurrence && t.recurrence !== 'none') metaParts.push(REC_LABELS[t.recurrence]);
    const pendingBadge = t._pendingSync
      ? ' <span class="tag soon">⏳ ממתין לסנכרון</span>'
      : '';

    return `
      <div class="list-row assigned-row assigned-${esc(t.assigned_to)} ${t.is_done ? 'done-item' : ''}${t._pendingSync ? ' is-pending-sync' : ''}">
        <button type="button" class="check-circle" data-action="toggle-task" data-id="${t.id}" aria-pressed="${t.is_done}" aria-label="סימון משימה"></button>
        <div class="row-main">
          <strong>${esc(t.title)}${pendingBadge}</strong>
          ${metaParts.length || isOverdue ? `
            <small>
              ${isOverdue ? '<span class="tag warn" style="margin-inline-end:4px">באיחור</span>' : ''}
              ${esc(metaParts.join(' · '))}
            </small>
          ` : ''}
        </div>
        <div class="row-end">
          ${renderAssigneeAvatar(t.assigned_to)}
          <div class="mini-links">
            <button type="button" data-action="edit-task-bill" data-id="${t.id}">עריכה</button>
            <button type="button" class="del" data-action="delete-row" data-table="tasks_and_bills" data-id="${t.id}">מחיקה</button>
          </div>
        </div>
      </div>
    `;
  };

  const viewEl = document.getElementById('view-tasks');
  viewEl.innerHTML = `
    <div class="section-head">
      <div>
        <h2>משימות וחשבונות הבית</h2>
        <p class="muted">ניהול שוטף וגשר מהיר מתשלום חשבון להזנת הוצאה.</p>
      </div>
      <div class="hero-actions">
        <button type="button" class="btn btn-ghost" data-action="add-bill">+ חשבון חדש</button>
        <button type="button" class="btn btn-primary" data-action="add-task">+ משימה חדשה</button>
      </div>
    </div>

    <div class="cols-2 tasks-cols">
      <div class="card task-section-card ${isBillsCollapsed ? 'is-collapsed' : ''}">
        <button
          type="button"
          class="task-section-toggle"
          data-section="bills"
          aria-expanded="${!isBillsCollapsed}"
        >
          <span class="task-section-title">
            <span aria-hidden="true">🧾</span>
            <span>חשבונות לתשלום</span>
            <span class="task-section-chevron" aria-hidden="true">${CHEVRON_SVG}</span>
          </span>
          <span class="task-section-count ${hasOverdueBill ? 'is-warn' : ''}">${bills.length}</span>
        </button>

        ${!isBillsCollapsed ? `
          <div class="task-section-body">
            ${bills.length
              ? bills.map(b => {
                  const diff = b.due_date ? dayDiff(b.due_date, today) : 99;
                  const badge = diff < 0 ? '<span class="tag warn">באיחור</span>' : diff <= 4 ? '<span class="tag soon">בקרוב</span>' : '';
                  const metaParts = [];
                  if (b.due_date) metaParts.push(`יעד: ${formatShortDate(b.due_date)}`);
                  if (REC_LABELS[b.recurrence]) metaParts.push(REC_LABELS[b.recurrence]);
                  const pendingBadge = b._pendingSync
                    ? ' <span class="tag soon">⏳ ממתין לסנכרון</span>'
                    : '';

                  return `
                    <div class="list-row assigned-row assigned-${esc(b.assigned_to)}${b._pendingSync ? ' is-pending-sync' : ''}">
                      <button type="button" class="check-circle" data-action="toggle-task" data-id="${b.id}" aria-pressed="false" title="סמן כשולם (בלי לרשום הוצאה)" aria-label="סימון חשבון כשולם"></button>
                      <div class="row-main">
                        <strong>${esc(b.title)}${pendingBadge}</strong>
                        <small>${esc(metaParts.join(' · '))}</small>
                      </div>
                      <div class="row-end">
                        <div class="bill-end-top">
                          ${badge}
                          ${b.estimated_amount_ils ? `<b>${formatMoney(b.estimated_amount_ils)}</b>` : ''}
                          ${renderAssigneeAvatar(b.assigned_to)}
                        </div>
                        <div class="mini-links" style="flex-wrap:wrap;justify-content:flex-end">
                          <button type="button" data-action="pay-bill" data-id="${b.id}">רשום הוצאה</button>
                          <button type="button" data-action="edit-task-bill" data-id="${b.id}">עריכה</button>
                          <button type="button" class="del" data-action="delete-row" data-table="tasks_and_bills" data-id="${b.id}">מחיקה</button>
                        </div>
                      </div>
                    </div>
                  `;
                }).join('')
              : '<p class="muted" style="margin-top:6px">אין חשבונות פתוחים כרגע.</p>'}
          </div>
        ` : ''}
      </div>

      <div class="card task-section-card ${isTasksCollapsed ? 'is-collapsed' : ''}">
        <button
          type="button"
          class="task-section-toggle"
          data-section="tasks"
          aria-expanded="${!isTasksCollapsed}"
        >
          <span class="task-section-title">
            <span aria-hidden="true">✅</span>
            <span>משימות</span>
            <span class="task-section-chevron" aria-hidden="true">${CHEVRON_SVG}</span>
          </span>
          <span class="task-section-count">${openTasks.length}</span>
        </button>

        ${!isTasksCollapsed ? `
          <div class="task-section-body">
            <div class="task-filter-bar">
              <div class="seg-filter">
                <button type="button" class="${state.taskFilter === 'all' ? 'on' : ''}" data-action="filter-tasks" data-id="all">כולם</button>
                <button type="button" class="seg-filter-avatar ${state.taskFilter === 'tomer' ? 'on' : ''}" data-action="filter-tasks" data-id="tomer">
                  ${renderSingleAvatar('tomer', 'xs')}<span>תומר</span>
                </button>
                <button type="button" class="seg-filter-avatar ${state.taskFilter === 'meitav' ? 'on' : ''}" data-action="filter-tasks" data-id="meitav">
                  ${renderSingleAvatar('meitav', 'xs')}<span>מיטב</span>
                </button>
              </div>
            </div>

            ${openTasks.length
              ? openTasks.map(renderTaskRow).join('')
              : '<p class="muted" style="margin-top:6px">אין משימות פתוחות כרגע.</p>'}

            ${doneTasks.length ? `
              <div class="tasks-done-drawer">
                <button type="button" class="tasks-done-toggle" id="tasks-done-toggle" aria-expanded="${isDoneDrawerOpen}">
                  <span>✓ הושלמו (${doneTasks.length})</span>
                  <span class="shop-cart-chevron" aria-hidden="true">${isDoneDrawerOpen ? '▲' : '▼'}</span>
                </button>
                ${isDoneDrawerOpen ? `
                  <div class="tasks-done-list">
                    ${doneTasks.map(renderTaskRow).join('')}
                  </div>
                ` : ''}
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
    </div>
  `;

  viewEl.querySelectorAll('.task-section-toggle').forEach(btn => {
    btn.onclick = () => {
      const y = window.scrollY;
      const key = btn.dataset.section;
      if (collapsedSections.has(key)) collapsedSections.delete(key);
      else collapsedSections.add(key);
      renderTasks();
      window.scrollTo(0, y);
    };
  });

  const doneToggle = document.getElementById('tasks-done-toggle');
  if (doneToggle) {
    doneToggle.onclick = () => {
      const y = window.scrollY;
      isDoneDrawerOpen = !isDoneDrawerOpen;
      renderTasks();
      window.scrollTo(0, y);
    };
  }
}
