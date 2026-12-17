import { state, personName } from '../state.js';
import { esc, formatShortDate } from '../utils.js';

export function renderSurprises() {
  const memos = state.memosAndUpgrades;

  document.getElementById('view-surprises').innerHTML = `
    <div class="section-head">
      <div>
        <h2>לוח הפתעות, פתקי ממו ושדרוגים 💌</h2>
        <p class="muted">השאירו פתקים אחד לשני או פרסמו עדכונים שקופצים אוטומטית בכניסה.</p>
      </div>
      <button class="btn btn-primary" data-action="new-surprise">+ פתק / שדרוג חדש</button>
    </div>

    <div class="grid-cards">
      ${memos.length
        ? memos.map(m => {
            const condText = m.release_condition === 'on_date'
              ? `מתוזמן ל-${formatShortDate(m.release_date)}`
              : m.release_condition === 'on_zero_balance'
                ? 'יקפוץ כשהמאזן בבית יתאפס ל-₪0'
                : 'קופץ מיד בכניסה';

            return `
              <article class="sticky-note ${m.kind === 'upgrade' ? 'upgrade' : ''} by-${esc(m.created_by)}">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                    <span class="tag ${m.kind === 'upgrade' ? 'ok' : `tag-role-${esc(m.created_by)}`}">${m.kind === 'upgrade' ? '🚀 שדרוג' : '💌 פתק ממו'}</span>
                    <small class="muted">מאת ${personName(m.created_by)} אל ${personName(m.target_user)}</small>
                  </div>
                  <h4>${esc(m.title)}</h4>
                  <p style="margin-top:6px;white-space:pre-line">${esc(m.body)}</p>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px dashed rgba(0,0,0,0.12)">
                  <small class="muted">${m.dismissed_popup ? '✓ נצפה והושתק' : condText}</small>
                  <div class="mini-links">
                    <button class="del" data-action="delete-row" data-table="memos_and_upgrades" data-id="${m.id}">מחיקה</button>
                  </div>
                </div>
              </article>
            `;
          }).join('')
        : '<div class="empty-box">לוח הפתקים ריק כרגע. כתבו פתק הפתעה ראשון!</div>'}
    </div>
  `;
}