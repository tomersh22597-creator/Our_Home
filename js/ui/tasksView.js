import { state, personName } from '../state.js';
import { esc, formatMoney, formatShortDate, dayDiff, todayISO } from '../utils.js';

const REC_LABELS = {
  none: 'חד-פעמי',
  weekly: 'כל שבוע',
  monthly: 'כל חודש',
  bimonthly: 'דו-חודשי'
};

export function renderTasks() {
  const today = todayISO();
  const bills = state.tasksAndBills.filter(i => i.item_type === 'bill' && !i.is_done);
  const tasks = state.tasksAndBills.filter(i =>
    i.item_type === 'task' &&
    (state.taskFilter === 'all' || i.assigned_to === state.taskFilter || i.assigned_to === 'both')
  );

  document.getElementById('view-tasks').innerHTML = `
    <div class="section-head">
      <div>
        <h2>משימות וחשבונות הבית</h2>
        <p class="muted">ניהול שוטף וגשר מהיר מתשלום חשבון להזנת הוצאה.</p>
      </div>
      <div class="hero-actions">
        <button class="btn btn-ghost" data-action="add-bill">+ חשבון חדש</button>
        <button class="btn btn-primary" data-action="add-task">+ משימה חדשה</button>
      </div>
    </div>

    <div class="cols-2">
      <div class="card">
        <h3>חשבונות לתשלום (${bills.length})</h3>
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
                    <div class="mini-links">
                      <button data-action="pay-bill" data-id="${b.id}">שילמנו · רשום הוצאה</button>
                      <button class="del" data-action="delete-row" data-table="tasks_and_bills" data-id="${b.id}">מחיקה</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')
          : '<p class="muted">אין חשבונות פתוחים כרגע.</p>'}
      </div>

      <div class="card">
        <div class="section-head" style="margin-bottom:10px">
          <h3 style="margin:0">משימות (${tasks.length})</h3>
          <div class="seg-filter">
            <button class="${state.taskFilter === 'all' ? 'on' : ''}" data-action="filter-tasks" data-id="all">כולם</button>
            <button class="${state.taskFilter === 'tomer' ? 'on' : ''}" data-action="filter-tasks" data-id="tomer">תומר</button>
            <button class="${state.taskFilter === 'meitav' ? 'on' : ''}" data-action="filter-tasks" data-id="meitav">מיטב</button>
          </div>
        </div>

        ${tasks.length
          ? tasks.map(t => `
              <div class="list-row assigned-row assigned-${esc(t.assigned_to)} ${t.is_done ? 'done-item' : ''}">
                <button class="check-circle" data-action="toggle-task" data-id="${t.id}" aria-pressed="${t.is_done}" aria-label="סימון משימה"></button>
                <div class="row-main">
                  <strong>${esc(t.title)}</strong>
                  <small>${t.due_date ? formatShortDate(t.due_date) : 'ללא תאריך'} · ${REC_LABELS[t.recurrence] || ''}</small>
                </div>
                <span class="tag tag-role-${esc(t.assigned_to)}">${personName(t.assigned_to)}</span>
                <div class="mini-links">
                  <button class="del" data-action="delete-row" data-table="tasks_and_bills" data-id="${t.id}">מחיקה</button>
                </div>
              </div>
            `).join('')
          : '<p class="muted">אין משימות ברשימה זו.</p>'}
      </div>
    </div>
  `;
}