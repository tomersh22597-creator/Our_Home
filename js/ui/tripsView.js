import { state } from '../state.js';
import { esc, num, formatMoney } from '../utils.js';

export function renderTrips() {
  const trips = state.spaces.filter(s => !s.is_home);

  document.getElementById('view-trips').innerHTML = `
    <div class="section-head">
      <div>
        <h2>מרחבי טיולים וחופשות ✈️</h2>
        <p class="muted">לכל טיול יש מאזן והוצאות משלו כדי לא לערבב עם הוצאות הבית.</p>
      </div>
      <button class="btn btn-primary" data-action="add-trip">+ פתיחת טיול חדש</button>
    </div>

    <div class="grid-cards">
      ${trips.length
        ? trips.map(trip => {
            const tripExpenses = state.expenses.filter(e => e.space_id === trip.id);
            const totalIls = tripExpenses.reduce((sum, e) => sum + num(e.amount_ils), 0);
            const isActive = state.activeSpaceId === trip.id;

            return `
              <article class="card" style="${isActive ? 'border-color:var(--theme-main);border-width:2px' : ''}">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                  <span style="font-size:28px">${esc(trip.icon || '✈️')}</span>
                  <span class="tag ${trip.is_archived ? '' : 'ok'}">${trip.is_archived ? 'בארכיון' : 'פעיל'}</span>
                </div>
                <h3>${esc(trip.name)}</h3>
                <p class="muted" style="margin-bottom:12px">מטבע ראשי: ${esc(trip.default_currency)} · ${tripExpenses.length} הוצאות</p>
                <p style="font-size:18px;font-weight:800;margin-bottom:14px">סה״כ הוצאות: ${formatMoney(totalIls)}</p>
                <div class="hero-actions">
                  <button class="btn btn-primary" data-action="switch-space-money" data-id="${trip.id}">מעבר להוצאות הטיול</button>
                  <button class="btn btn-ghost" data-action="toggle-archive-trip" data-id="${trip.id}">
                    ${trip.is_archived ? 'החזר לפעיל' : 'העבר לארכיון'}
                  </button>
                </div>
              </article>
            `;
          }).join('')
        : '<div class="empty-box">עוד לא נפתחו מרחבי טיולים. לחצו למעלה כדי לפתוח מרחב לטיול הבא!</div>'}
    </div>
  `;
}