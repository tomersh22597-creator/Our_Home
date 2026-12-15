import { SHOP_DEPARTMENTS } from '../config.js';
import { state, personName } from '../state.js';
import { esc } from '../utils.js';

export function renderShop() {
  const items = state.shoppingItems || [];
  const frequents = state.frequentProducts || [];

  const checkedCount = items.filter(i => i.is_checked).length;
  const allChecked = items.length > 0 && checkedCount === items.length;

  const grouped = SHOP_DEPARTMENTS.map(dept => ({
    dept,
    list: items.filter(i => (i.department || 'אחר') === dept)
  })).filter(g => g.list.length > 0);

  const extraItems = items.filter(i => !SHOP_DEPARTMENTS.includes(i.department || 'אחר'));
  if (extraItems.length) grouped.push({ dept: 'אחר', list: extraItems });

  document.getElementById('view-shop').innerHTML = `
    <div class="card hero-card">
      <div>
        <p class="eyebrow" style="color:var(--muted)">לוח המקרר המשותף 🛒</p>
        <h2>${items.length ? `סומנו ${checkedCount} מתוך ${items.length} פריטים` : 'רשימת הקניות ריקה'}</h2>
        <p class="muted">לחצו על שורת מוצר לסימון מהיר בסופר.</p>
      </div>
      <div class="hero-actions">
        ${items.length ? `
          <button class="btn btn-ghost" data-action="toggle-all-shop" data-target="${allChecked ? '0' : '1'}">
            ${allChecked ? 'בטל בחירת הכל' : 'בחר הכל ✓'}
          </button>
        ` : ''}
        ${checkedCount > 0 ? `
          <button class="btn btn-primary" data-action="finish-shop">
            סיימנו קנייה וניקוי (${checkedCount})
          </button>
        ` : ''}
      </div>
    </div>

    <div class="card" style="margin-bottom:16px">
      <form id="shop-add-form" class="form-row-2" style="grid-template-columns:2fr 1fr auto;align-items:end">
        <label>הוספת מוצר לרשימה
          <input name="title" required placeholder="למשל: חלב, עגבניות, חזה עוף">
        </label>
        <label>מחלקה
          <select name="department">
            ${SHOP_DEPARTMENTS.map(d => `<option value="${esc(d)}">${esc(d)}</option>`).join('')}
          </select>
        </label>
        <button type="submit" class="btn btn-primary">+ הוסף</button>
      </form>

      ${frequents.length ? `
        <div style="margin-top:12px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <small class="muted">הוספה מהירה ממוצרים קבועים:</small>
            <button type="button" class="mini-links" data-action="new-frequent-prod" style="background:none;border:none;color:var(--theme-main);font-weight:700;cursor:pointer">+ מוצר קבוע</button>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${frequents.slice(0, 14).map(fp => `
              <button type="button" class="tag" style="cursor:pointer;touch-action:manipulation" data-action="quick-add-prod" data-id="${fp.id}">
                + ${esc(fp.title)}
              </button>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </div>

    ${grouped.length
      ? grouped.map(g => `
          <div class="card" style="margin-bottom:12px">
            <h3 style="margin-bottom:8px">${esc(g.dept)} (${g.list.length})</h3>
            ${g.list.map(item => `
              <div class="list-row shop-item-row" data-action="toggle-shop" data-id="${item.id}" style="${item.is_checked ? 'opacity:0.55' : ''}">
                <div style="display:flex;align-items:center;gap:12px;flex:1">
                  <input type="checkbox" ${item.is_checked ? 'checked' : ''} tabindex="-1">
                  <div class="row-main">
                    <strong style="${item.is_checked ? 'text-decoration:line-through' : ''}">${esc(item.title)} ${item.qty && item.qty !== '1' ? `(${esc(item.qty)})` : ''}</strong>
                    <small>הוסיף/ה ${personName(item.added_by)}</small>
                  </div>
                </div>
                <button type="button" class="btn btn-ghost" data-action="delete-row" data-table="shopping_items" data-id="${item.id}" style="padding:6px 10px" aria-label="מחק פריט">✕</button>
              </div>
            `).join('')}
          </div>
        `).join('')
      : '<div class="empty-box">אין פריטים ברשימה כרגע. הוסיפו מוצרים למעלה!</div>'}
  `;
}