/**
 * ניהול מצב האפליקציה בזיכרון (Single Source of Truth עבור ממשק המשתמש).
 */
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
  }
};

export const getHomeSpace = () => state.spaces.find(s => s.is_home) || state.spaces[0] || null;
export const getActiveSpace = () => state.spaces.find(s => s.id === state.activeSpaceId) || getHomeSpace();
export const personName = role => (role === 'tomer' ? 'תומר' : role === 'meitav' ? 'מיטב' : 'שניהם');