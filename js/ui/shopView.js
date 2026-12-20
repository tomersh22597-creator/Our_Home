import { SHOP_DEPARTMENTS } from '../config.js';
import { state, personName } from '../state.js';
import { esc } from '../utils.js';

let cartExpanded = false;
let prevAllChecked = false;

function renderShopRow(item, showDepartment = false) {
  return `
    <div class="list-row shop-item-row ${item.is_checked ? 'is-checked' : ''}" data-action="toggle-shop" data-id="${item.id}">
      <div class="shop-item-main">
        <input type="checkbox" ${item.is_checked ? 'checked' : ''} tabindex="-1">
        <div class="row-main">
          <strong>${esc(item.title)} ${item.qty && item.qty !== '1' ? `(${esc(item.qty)})` : ''}</strong>
          <small>${showDepartment ? `${esc(item.department || 'אחר')} · ` : ''}הוסיף/ה ${personName(item.added_by)}</small>
        </div>
      </div>
      <button type="button" class="btn btn-ghost" data-action="delete-row" data-table="shopping_items" data-id="${item.id}" style="padding:6px 10px" aria-label="מחק פריט">✕</button>
    </div>
  `;
}

export function renderShop() {
  const items = state.shoppingItems || [];
  const frequents = state.frequentProducts || [];

  const uncheckedItems = items.filter(i => !i.is_checked);
  const checkedItems = items.filter(i => i.is_checked);
  const allChecked = items.length > 0 && uncheckedItems.length === 0;

  // פתיחה אוטומטית של העגלה אם כל הפריטים סומנו (למשל אחרי "בחר הכל") כדי שיהיה נוח להסיר מה שלא נרכש
  if (checkedItems.length === 0) {
    cartExpanded = false;
  } else if (allChecked && !prevAllChecked) {
    cartExpanded = true;
  }
  prevAllChecked = allChecked;

  // חלוקת הפריטים שנותרו לקנייה בלבד לפי מחלקות
  const grouped = SHOP_DEPARTMENTS.map(dept => ({
    dept,
    list: uncheckedItems.filter(i => (i.department || 'אחר') === dept)
  })).filter(g => g.list.length > 0);

  const extraItems = uncheckedItems.filter(i => !SHOP_DEPARTMENTS.includes(i.department || 'אחר'));
  if (extraItems.length) grouped.push({ dept: 'אחר', list: extraItems });

  const headline = !items.length
    ? 'רשימת הקניות ריקה'
    : allChecked
      ? 'כל המוצרים כבר בעגלה! 🎉'
      : `נשארו ${uncheckedItems.length} מתוך ${items.length} פריטים לקנייה`;

  const subline = !items.length
    ? 'הוסיפו מוצרים למטה או בחרו מהמוצרים הקבועים.'
    : allChecked
      ? 'לחצו על מוצר כדי להחזיר אותו לרשימה, או סיימו קנייה להעברה להוצאה.'
      : 'לחצו על מוצר בסופר — הוא יירד אוטומטית לתחתית העגלה.';

  document.getElementById('view-shop').innerHTML = `
    <div class="card hero-card">
      <div>
        <p class="eyebrow" style="color:var(--muted)">לוח המקרר המשותף 🛒</p>
        <h2>${headline}</h2>
        <p class="muted">${subline}</p>
      </div>
      <div class="hero-actions">
        ${items.length ? `
          <button class="btn btn-ghost" data-action="toggle-all-shop" data-target="${allChecked ? '0' : '1'}">
            ${allChecked ? 'בטל בחירת הכל' : 'בחר הכל ✓'}
          </button>
        ` : ''}
        ${checkedItems.length > 0 ? `
          <button class="btn btn-primary" data-action="finish-shop">
            סיימנו קנייה וניקוי (${checkedItems.length})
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
            ${g.list.map(item => renderShopRow(item, false)).join('')}
          </div>
        `).join('')
      : (!items.length ? '<div class="empty-box">אין פריטים ברשימה כרגע. הוסיפו מוצרים למעלה!</div>' : '')}

    ${checkedItems.length ? `
      <div class="card shop-cart-card ${cartExpanded ? 'open' : ''}">
        <button type="button" id="shop-cart-toggle" class="shop-cart-toggle" aria-expanded="${cartExpanded}">
          <span class="shop-cart-title">✓ כבר בעגלה (${checkedItems.length})</span>
          <span class="shop-cart-chevron" aria-hidden="true">${cartExpanded ? '▲' : '▼'}</span>
        </button>
        ${cartExpanded ? `
          <div class="shop-cart-list">
            ${checkedItems.map(item => renderShopRow(item, true)).join('')}
          </div>
        ` : ''}
      </div>
    ` : ''}
  `;

  const toggleBtn = document.getElementById('shop-cart-toggle');
  if (toggleBtn) {
    toggleBtn.onclick = () => {
      cartExpanded = !cartExpanded;
      renderShop();
    };
  }
}