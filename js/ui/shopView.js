import { SHOP_DEPARTMENTS } from '../config.js';
import { state } from '../state.js';
import { esc } from '../utils.js';

export function renderShop() {
  const checkedCount = state.shoppingItems.filter(i => i.is_checked).length;

  const grouped = SHOP_DEPARTMENTS.map(dept => ({
    dept,
    items: state.shoppingItems.filter(i => (i.department || 'אחר') === dept)
  })).filter(g => g.items.length > 0);

  document.getElementById('view-shop').innerHTML = `
    <div class="section-head">
      <div>
        <h2>לוח קניות על המקרר 🧲</h2>
        <p class="muted">סמנו תוך כדי סיבוב בסופר, ובסיום נקו והזינו ישירות כהוצאה.</p>
      </div>
      <button class="btn btn-accent" data-action="finish-shop" ${checkedCount === 0 ? 'disabled' : ''}>
        סיימנו קנייה וניקוי (${checkedCount}) 🧹
      </button>
    </div>

    <form id="shop-add-form" class="card shop-form" autocomplete="off">
      <input name="title" required placeholder="מה חסר בבית? (למשל: קוטג׳, עגבניות)">
      <select name="department">
        ${SHOP_DEPARTMENTS.map(d => `<option value="${d}">${d}</option>`).join('')}
      </select>
      <button class="btn btn-primary" type="submit">+ הוספה</button>
    </form>

    <div class="card" style="margin-bottom:16px">
      <h3 style="font-size:15px;margin-bottom:8px">מוצרים קבועים · קליק להוספה לרשימה</h3>
      <div class="quick-chips">
        ${state.frequentProducts.map(p => `
          <span class="chip-pill">
            <button type="button" data-action="quick-add-prod" data-id="${p.id}">${esc(p.title)}</button>
            <button type="button" class="x" data-action="delete-row" data-table="frequent_products" data-id="${p.id}" aria-label="הסרה">×</button>
          </span>
        `).join('')}
        <span class="chip-pill add-new">
          <button type="button" data-action="new-frequent-prod">+ מוצר קבוע חדש</button>
        </span>
      </div>
    </div>

    <div class="fridge-board">
      <span class="magnet-pin left"></span>
      <span class="magnet-pin right"></span>
      ${grouped.length
        ? grouped.map(g => `
            <div class="dept-group">
              <h4>${esc(g.dept)}</h4>
              ${g.items.map(item => `
                <div class="list-row ${item.is_checked ? 'done-item' : ''}">
                  <button class="check-circle" data-action="toggle-shop" data-id="${item.id}" aria-pressed="${item.is_checked}" aria-label="סימון פריט"></button>
                  <div class="row-main"><strong>${esc(item.title)}</strong></div>
                  <div class="mini-links">
                    <button class="del" data-action="delete-row" data-table="shopping_items" data-id="${item.id}">הסרה</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `).join('')
        : '<p class="muted" style="text-align:center;padding:18px 0">הלוח ריק! הוסיפו מוצרים מלמעלה.</p>'}
    </div>
  `;
}