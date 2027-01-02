import { SHOP_DEPARTMENTS } from '../config.js';
import { state, personName } from '../state.js';
import { esc } from '../utils.js';

const DEPARTMENT_ICONS = {
  'פירות וירקות': '🥬',
  'מוצרי חלב': '🥛',
  'בשר ודגים': '🥩',
  'מאפים': '🥖',
  'מזווה': '🥫',
  'ניקיון ופארם': '🧼',
  'אחר': '📌'
};

// סדר הבדיקה משמעותי: ביטויים ספציפיים נבדקים לפני מילים כלליות (למשל "רסק עגבניות" לפני "עגבני")
const DEPARTMENT_KEYWORDS = [
  { dept: 'מזווה', words: ['רסק עגבני', 'מלפפון חמוץ', 'מלפפונים חמוצים', 'חלב קוקוס', 'שמן זית', 'דפי אורז', 'חמאת בוטנים'] },
  { dept: 'מוצרי חלב', words: ['חלב סויה', 'חלב שקדים', 'חלב שיבולת', 'חלב', 'קוטג', 'גבינ', 'יוגורט', 'שמנת', 'חמאה', 'מילקי', 'דני', 'ביצים', 'ביצה', 'לבן', 'אשל', 'מעדן', 'מוצרלה', 'פרמזן', 'צהובה', 'בולגרית', 'צפתית', 'פטה', 'ריקוטה', 'מסקרפונה', 'טופו', 'לאבנה', 'לבנה'] },
  { dept: 'ניקיון ופארם', words: ['נייר טואלט', 'מגבונים', 'סבון', 'שמפו', 'מרכך', 'משחת שיניים', 'מברשת', 'דאודורנט', 'אקונומיקה', 'נוזל כלים', 'טבליות', 'מדיח', 'כביסה', 'שקיות זבל', 'שקיות אשפה', 'נייר סופג', 'ספוג', 'סקוטש', 'נייר כסף', 'אלומיניום', 'נייר אפייה', 'ניילון נצמד', 'פלסטר', 'אדוויל', 'אקמול', 'קרם', 'ניקיון', 'פארם'] },
  { dept: 'בשר ודגים', words: ['עוף', 'חזה', 'פרגית', 'כרעיים', 'שניצל', 'בקר', 'טחון', 'סטייק', 'אנטריקוט', 'המבורגר', 'קבב', 'נקניק', 'פסטרמה', 'סלמי', 'סלמון', 'דניס', 'לברק', 'אמנון', 'מושט', 'דג', 'בשר', 'כבד', 'הודו'] },
  { dept: 'מאפים', words: ['לחם', 'פית', 'לחמני', 'באגט', 'בגט', 'חלה', 'גבטה', "ג'בטה", 'פוקאצ', 'בורקס', 'קרואסון', 'עוגה', 'עוגיות', 'טורטי', 'מאפה', 'רוגלך', 'בייגל'] },
  { dept: 'פירות וירקות', words: ['עגבני', 'מלפפ', 'בצל', 'שום', 'תפוח', 'בננ', 'לימון', 'אבוקדו', 'חסה', 'גזר', 'פלפל', 'גמב', 'תות', 'ענב', 'אבטיח', 'מלון', 'כרוב', 'כרובית', 'ברוקולי', 'קישוא', 'חציל', 'בטטה', 'תפוד', 'פטרוזילי', 'כוסברה', 'נענע', 'שמיר', 'בזיליקום', 'פטריות', 'סלרי', 'קולורבי', 'תפוז', 'קלמנטינ', 'מנגו', 'אגס', 'אפרסק', 'נקטרינ', 'שזיף', 'קיווי', 'צנונית', 'ירק', 'פיר'] },
  { dept: 'מזווה', words: ['פסטה', 'אורז', 'פתיתים', 'קוסקוס', 'קמח', 'סוכר', 'מלח', 'שמן', 'חומץ', 'רסק', 'רוטב', 'סויה', 'טריאקי', 'קטשופ', 'מיונז', 'חרדל', 'טחינה', 'חומוס', 'שימורים', 'טונה', 'תירס', 'זיתים', 'חמוצים', 'קפה', 'תה', 'שוקולד', 'במבה', 'ביסלי', 'חטיף', 'קורנפלקס', 'גרנולה', 'שיבולת', 'דבש', 'סילאן', 'ריבה', 'אגוזים', 'שקדים', 'עדשים', 'שעועית', 'נודלס', 'תבלין', 'פפריקה', 'כמון', 'מים', 'סודה', 'קולה', 'בירה', 'יין', 'מיץ'] }
];

const collapsedDepts = new Set();
let cartExpanded = false;
let prevAllChecked = false;

function detectDepartmentFromTitle(text) {
  const lower = (text || '').trim().toLowerCase();
  if (lower.length < 2) return null;
  for (const rule of DEPARTMENT_KEYWORDS) {
    if (SHOP_DEPARTMENTS.includes(rule.dept) && rule.words.some(w => lower.includes(w))) {
      return rule.dept;
    }
  }
  return null;
}

function renderShopRow(item, showDepartment = false) {
  const deptIcon = DEPARTMENT_ICONS[item.department] || '📌';
  const pendingBadge = item._pendingSync
    ? ' <span class="tag soon">⏳ ממתין לסנכרון</span>'
    : '';
  return `
    <div class="list-row shop-item-row ${item.is_checked ? 'is-checked' : ''}${item._pendingSync ? ' is-pending-sync' : ''}" data-action="toggle-shop" data-id="${item.id}">
      <div class="shop-item-main">
        <input type="checkbox" ${item.is_checked ? 'checked' : ''} tabindex="-1">
        <div class="row-main">
          <strong>${esc(item.title)} ${item.qty && item.qty !== '1' ? `(${esc(item.qty)})` : ''}${pendingBadge}</strong>
          <small>${showDepartment ? `${deptIcon} ${esc(item.department || 'אחר')} · ` : ''}נוסף ע״י ${personName(item.added_by)}</small>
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
  const openTitlesSet = new Set(uncheckedItems.map(i => (i.title || '').trim().toLowerCase()));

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

  // ניקוי מחלקות שהתרוקנו כדי שבפעם הבאה שמוסיפים אליהן הן ייפתחו אוטומטית
  const activeDeptSet = new Set(grouped.map(g => g.dept));
  for (const d of collapsedDepts) {
    if (!activeDeptSet.has(d)) collapsedDepts.delete(d);
  }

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

  const viewEl = document.getElementById('view-shop');
  viewEl.innerHTML = `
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
      <form id="shop-add-form" class="shop-add-form">
        <label class="shop-add-title">הוספת מוצר לרשימה
          <input name="title" type="text" enterkeyhint="done" autocomplete="off" required placeholder="למשל: חלב, עגבניות, חזה עוף">
        </label>
        <div class="shop-add-controls">
          <label class="shop-add-dept">מחלקה
            <select name="department">
              ${SHOP_DEPARTMENTS.map(d => `<option value="${esc(d)}">${DEPARTMENT_ICONS[d] || '📌'} ${esc(d)}</option>`).join('')}
            </select>
          </label>
          <button type="submit" class="btn btn-primary shop-add-submit">+ הוסף</button>
        </div>
      </form>

      <div class="shop-freq-box">
        <div class="shop-freq-head">
          <small class="muted">הוספה מהירה ממוצרים קבועים:</small>
          <button type="button" class="shop-freq-new-btn" data-action="new-frequent-prod">+ מוצר קבוע</button>
        </div>
        ${frequents.length ? `
          <div class="shop-freq-list">
            ${frequents.slice(0, 14).map(fp => {
              const inList = openTitlesSet.has((fp.title || '').trim().toLowerCase());
              return `
                <button
                  type="button"
                  class="tag shop-freq-chip ${inList ? 'is-in-list' : ''}"
                  data-action="quick-add-prod"
                  data-id="${fp.id}"
                  ${inList ? 'disabled title="כבר נמצא ברשימה"' : ''}
                >
                  ${inList ? '✓' : '+'} ${esc(fp.title)}
                </button>
              `;
            }).join('')}
          </div>
        ` : '<small class="muted">הוסיפו מוצרים שקונים כל שבוע כדי להוסיף אותם בלחיצה אחת.</small>'}
      </div>
    </div>

    ${grouped.length
      ? grouped.map(g => {
          const isCollapsed = collapsedDepts.has(g.dept);
          return `
            <div class="card shop-dept-card ${isCollapsed ? 'is-collapsed' : ''}">
              <button type="button" class="shop-dept-toggle" data-dept="${esc(g.dept)}" aria-expanded="${!isCollapsed}">
                <span class="shop-dept-title">
                  <span aria-hidden="true">${DEPARTMENT_ICONS[g.dept] || '📌'}</span>
                  <span>${esc(g.dept)}</span>
                  <span class="shop-dept-chevron" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                  </span>
                </span>
                <span class="shop-dept-count">${g.list.length}</span>
              </button>
              ${isCollapsed ? '' : `
                <div class="shop-dept-items">
                  ${g.list.map(item => renderShopRow(item, false)).join('')}
                </div>
              `}
            </div>
          `;
        }).join('')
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

  // קיפול ופתיחה של כל מחלקה בנפרד תוך שמירת מיקום הגלילה
  viewEl.querySelectorAll('.shop-dept-toggle').forEach(btn => {
    btn.onclick = () => {
      const y = window.scrollY;
      const dept = btn.dataset.dept;
      if (collapsedDepts.has(dept)) collapsedDepts.delete(dept);
      else collapsedDepts.add(dept);
      renderShop();
      window.scrollTo(0, y);
    };
  });

  // זיהוי אוטומטי של מחלקה תוך כדי הקלדה (כל עוד המשתמש לא בחר מחלקה ידנית)
  const addForm = document.getElementById('shop-add-form');
  if (addForm) {
    let manualDept = false;
    addForm.department.addEventListener('change', () => {
      manualDept = true;
    });
    addForm.title.addEventListener('input', () => {
      const val = addForm.title.value;
      if (!val.trim()) {
        manualDept = false;
        return;
      }
      if (!manualDept) {
        const autoDept = detectDepartmentFromTitle(val);
        if (autoDept && addForm.department.value !== autoDept) {
          addForm.department.value = autoDept;
        }
      }
    });
  }

  const toggleBtn = document.getElementById('shop-cart-toggle');
  if (toggleBtn) {
    toggleBtn.onclick = () => {
      const y = window.scrollY;
      cartExpanded = !cartExpanded;
      renderShop();
      window.scrollTo(0, y);
    };
  }
}
