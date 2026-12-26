/**
 * קובץ הגדרות וקבועים מרכזיים של האפליקציה.
 */
export const SUPABASE_CONFIG = {
  url: 'https://wkgfsyzuhrwofvhqssgt.supabase.co',
  publishableKey: 'sb_publishable_VBzVahar-7ELv_qorFnZzg_ytmCISYq'
};

export const CURRENCIES = {
  ILS: '₪ שקל',
  USD: '$ דולר',
  EUR: '€ אירו',
  GBP: '£ לירה',
  INR: '₹ רופי',
  THB: '฿ באט'
};

export const DEFAULT_HOME_CATEGORIES = [
  { name: 'סופר', icon: '🛒' },
  { name: 'אוכל בחוץ', icon: '🍽️' },
  { name: 'חשבונות', icon: '🧾' },
  { name: 'שכירות', icon: '🏠' },
  { name: 'לבית', icon: '🛋️' },
  { name: 'בילויים', icon: '🎉' },
  { name: 'נסיעות', icon: '✈️' },
  { name: 'אחר', icon: '📌' }
];

export const DEFAULT_TRIP_CATEGORIES = [
  { name: 'טיסות', icon: '✈️' },
  { name: 'לינה', icon: '🏨' },
  { name: 'אוכל ושתייה', icon: '🍽️' },
  { name: 'תחבורה', icon: '🚕' },
  { name: 'אטרקציות', icon: '🎟️' },
  { name: 'שופינג', icon: '🛍️' },
  { name: 'ביטוח ולוגיסטיקה', icon: '🧳' },
  { name: 'אחר', icon: '📌' }
];

export const EXPENSE_CATEGORIES = DEFAULT_HOME_CATEGORIES.map(c => c.name);

export const CATEGORY_EMOJI_CHOICES = [
  '🏷️', '🛒', '🍽️', '☕', '💊', '🎁', '🚗', '✈️',
  '🏨', '🚕', '🎟️', '🛍️', '🏠', '🧾', '🛋️', '🎉',
  '🎭', '🏋️', '💆', '🍸', '🐾', '📱', '🧳', '📌'
];

export const SHOP_DEPARTMENTS = [
  'פירות וירקות',
  'מוצרי חלב',
  'בשר ודגים',
  'מאפים',
  'מזווה',
  'ניקיון ופארם',
  'אחר'
];
