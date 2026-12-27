import { state, personName } from '../state.js';
import { esc, formatMoney, formatShortDate, dayDiff, todayISO } from '../utils.js';

const REC_LABELS = {
  none: 'חד-פעמי',
  weekly: 'כל שבוע',
  monthly: 'כל חודש',
  bimonthly: 'דו-חודשי'
};

const collapsedSections = new Set(); // 'bills' | 'tasks'

const CHEVRON_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';

export function renderTasks() {
  const today = todayISO();
  const bills = state.tasksAndBills.filter(i => i.item_type === 'bill' && !i.is_done);
  const tasks = state.tasksAndBills.filter(i =>
    i.item_type === 'task' &&
    (state.taskFilter === 'all' || i.assigned_to === state.taskFilter || i.assigned_to === 'both')
  );

  const hasOverdueBill = bills.some(b => b.due_date && dayDiff(b.due_date, today) < 0);
  const isBillsCollapsed = collapsedSections.has('bills');
  const isTasksCollapsed = collapsedSections.has('tasks');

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
                  return `
                    <div class="list-row assigned-row assigned-${esc(b.assigned_to)}">
                      <div class="row-main">
                        <strong>${esc(b.title)}</strong>
                        <small>
                          <span class="payer-pill role-${esc(b.assigned_to)}">${personName(b.assigned_to)}</span>
                          ${b.due_date ? `יעד: ${formatShortDate(b.due_date)}` : ''} · ${REC_LABELS[b.recurrence] || ''}
                        </small>
                      </div>
                      <div class="row-end">
                        ${badge}
                        ${b.estimated_amount_ils ? `<b>${formatMoney(b.estimated_amount_ils)}</b>` : ''}
                        <div class="mini-links" style="flex-wrap:wrap;justify-content:flex-end">
                          <button type="button" data-action="pay-bill" data-id="${b.id}">שילמנו · רשום הוצאה</button>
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
          <span class="task-section-count">${tasks.length}</span>
        </button>

        ${!isTasksCollapsed ? `
          <div class="task-section-body">
            <div class="task-filter-bar">
              <div class="seg-filter">
                <button type="button" class="${state.taskFilter === 'all' ? 'on' : ''}" data-action="filter-tasks" data-id="all">כולם</button>
                <button type="button" class="${state.taskFilter === 'tomer' ? 'on' : ''}" data-action="filter-tasks" data-id="tomer">תומר</button>
                <button type="button" class="${state.taskFilter === 'meitav' ? 'on' : ''}" data-action="filter-tasks" data-id="meitav">מיטב</button>
              </div>
            </div>

            ${tasks.length
              ? tasks.map(t => `
                  <div class="list-row assigned-row assigned-${esc(t.assigned_to)} ${t.is_done ? 'done-item' : ''}">
                    <button type="button" class="check-circle" data-action="toggle-task" data-id="${t.id}" aria-pressed="${t.is_done}" aria-label="סימון משימה"></button>
                    <div class="row-main">
                      <strong>${esc(t.title)}</strong>
                      <small>${t.due_date ? formatShortDate(t.due_date) : 'ללא תאריך'} · ${REC_LABELS[t.recurrence] || ''}</small>
                    </div>
                    <div class="row-end">
                      <span class="tag tag-role-${esc(t.assigned_to)}">${personName(t.assigned_to)}</span>
                      <div class="mini-links">
                        <button type="button" data-action="edit-task-bill" data-id="${t.id}">עריכה</button>
                        <button type="button" class="del" data-action="delete-row" data-table="tasks_and_bills" data-id="${t.id}">מחיקה</button>
                      </div>
                    </div>
                  </div>
                `).join('')
              : '<p class="muted" style="margin-top:6px">אין משימות ברשימה זו.</p>'}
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
}
