import { DEFAULT_HOME_CATEGORIES, DEFAULT_TRIP_CATEGORIES } from './config.js';

/**
 * פלטת צבעים אישית מותאמת לקריאות גבוהה עם גופן Assistant ורקע הפשתן.
 */
export const USER_COLOR_PALETTE = [
  { id: 'sage',       name: 'מרווה',      hex: '#2E5A44', dark: '#214232', soft: '#E3EDE7', tint: 'rgba(46, 90, 68, 0.09)' },
  { id: 'plum',       name: 'שזיף רך',    hex: '#7A4988', dark: '#5A3365', soft: '#F1E8F4', tint: 'rgba(122, 73, 136, 0.09)' },
  { id: 'ocean',      name: 'כחול ים',    hex: '#2B5B84', dark: '#1E4160', soft: '#E2EDF6', tint: 'rgba(43, 91, 132, 0.09)' },
  { id: 'terracotta', name: 'טרקוטה',     hex: '#B85032', dark: '#8E3B23', soft: '#F8E7E1', tint: 'rgba(184, 80, 50, 0.09)' },
  { id: 'rose',       name: 'ורוד עתיק',  hex: '#B54869', dark: '#8B344F', soft: '#F8E6EC', tint: 'rgba(181, 72, 105, 0.09)' },
  { id: 'teal',       name: 'טורקיז עמוק', hex: '#1F6F78', dark: '#155158', soft: '#E0F1F3', tint: 'rgba(31, 111, 120, 0.09)' },
  { id: 'indigo',     name: 'אינדיגו',    hex: '#435399', dark: '#303C73', soft: '#E6E9F6', tint: 'rgba(67, 83, 153, 0.09)' },
  { id: 'ochre',      name: 'חרדל חם',    hex: '#9A6318', dark: '#734810', soft: '#F7EEDB', tint: 'rgba(154, 99, 24, 0.10)' }
];

export const state = {
  user: null,              // { email, role: 'tomer' | 'meitav', display_name }
  activeSpaceId: null,     // UUID של המרחב הפעיל (הבית או טיול)
  activeTab: 'overview',   // הטאב הפעיל
  taskFilter: 'all',       // סינון משימות: 'all' | 'tomer' | 'meitav'

  spaces: [],
  periods: [],
  expenses: [],
  shoppingItems: [],
  frequentProducts: [],
  tasksAndBills: [],
  memosAndUpgrades: [],
  avatars: {
    tomer: '',
    meitav: ''
  },
  userColors: {
    tomer: '#2E5A44',
    meitav: '#7A4988'
  }
};

export const getHomeSpace = () => state.spaces.find(s => s.is_home) || state.spaces[0] || null;
export const getActiveSpace = () => state.spaces.find(s => s.id === state.activeSpaceId) || getHomeSpace();
export const personName = role => (
  role === 'tomer' ? 'תומר'
    : role === 'meitav' ? 'מיטב'
      : role === 'credit' ? 'שובר / קרדיט'
        : 'שניהם'
);

/**
 * מחשב את החלק האישי של המשתמש המחובר מתוך הוצאה (לתצוגת סכום אישי + מתוך הסה״כ).
 */
export function getMyExpenseShare(expense, role = state.user?.role) {
  const total = Number(expense?.amount_ils) || 0;
  if (expense?.paid_by === 'credit' || (role !== 'tomer' && role !== 'meitav')) {
    return { myShare: total, myPct: 100, total, isSplit: false };
  }
  const tomerPct = Math.round((Number(expense?.split_tomer_pct) || 0) * 100) / 100;
  const tomerShare = Math.round(total * tomerPct) / 100;
  const myPct = role === 'tomer' ? tomerPct : Math.round((100 - tomerPct) * 100) / 100;
  const myShare = role === 'tomer' ? tomerShare : Math.round((total - tomerShare) * 100) / 100;
  return {
    myShare,
    myPct,
    total,
    isSplit: myPct < 99.99
  };
}


/**
 * מחזיר את רשימת הקטגוריות הפעילות של מרחב ({ name, icon }), עם נפילה אוטומטית לתבנית בית/טיול.
 */
export function getSpaceCategories(space = getActiveSpace()) {
  if (Array.isArray(space?.categories) && space.categories.length > 0) {
    return space.categories
      .map(c => (typeof c === 'string'
        ? { name: c.trim(), icon: '🏷️' }
        : { name: String(c?.name || '').trim(), icon: String(c?.icon || '🏷️').trim() || '🏷️' }))
      .filter(c => c.name);
  }
  const fallback = space && space.is_home === false ? DEFAULT_TRIP_CATEGORIES : DEFAULT_HOME_CATEGORIES;
  return fallback.map(c => ({ ...c }));
}

/**
 * מחזיר את האימוג'י המתאים לקטגוריה במרחב (כולל גיבוי לתבניות ברירת המחדל).
 */
export function getCategoryIcon(catName, space = getActiveSpace()) {
  const spaceCats = getSpaceCategories(space);
  const found = spaceCats.find(c => c.name === catName)
    || DEFAULT_HOME_CATEGORIES.find(c => c.name === catName)
    || DEFAULT_TRIP_CATEGORIES.find(c => c.name === catName);
  return found?.icon || '🏷️';
}

/**
 * מחזיר את קטגוריות המרחב + כל קטגוריה היסטורית שעדיין מופיעה בהוצאות שלו (לגרפים ולפילטרים).
 */
export function getAllUsedCategories(space = getActiveSpace(), expensesList = null) {
  const base = getSpaceCategories(space);
  const seen = new Set(base.map(c => c.name));
  const source = expensesList || (space ? state.expenses.filter(e => e.space_id === space.id) : []);

  source.forEach(e => {
    const name = String(e.category || '').trim();
    if (name && !seen.has(name)) {
      seen.add(name);
      base.push({ name, icon: getCategoryIcon(name, space) });
    }
  });
  return base;
}

export function getColorMeta(hex) {
  return USER_COLOR_PALETTE.find(c => c.hex.toLowerCase() === String(hex || '').toLowerCase()) || USER_COLOR_PALETTE[0];
}

/**
 * מעדכן את משתני ה-CSS הגלובליים לפי הצבעים האישיים של תומר ומיטב
 * וקובע את צבע הכפתורים הראשי לפי המשתמש המחובר כעת.
 */
export function applyUserColors() {
  const root = document.documentElement;
  for (const role of ['tomer', 'meitav']) {
    const c = getColorMeta(state.userColors[role]);
    root.style.setProperty(`--${role}-color`, c.hex);
    root.style.setProperty(`--${role}-dark`, c.dark);
    root.style.setProperty(`--${role}-soft`, c.soft);
    root.style.setProperty(`--${role}-tint`, c.tint);
  }

  if (state.user?.role) {
    const active = getColorMeta(state.userColors[state.user.role]);
    root.style.setProperty('--theme-main', active.hex);
    root.style.setProperty('--theme-dark', active.dark);
    root.style.setProperty('--theme-soft', active.soft);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', active.hex);
  }
}
