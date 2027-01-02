import { state } from './state.js';

const SNAPSHOT_KEY = 'our_home_snapshot_v1';
const OUTBOX_KEY = 'our_home_outbox_v1';

export function isOnline() {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(err => {
      console.warn('Service Worker registration failed:', err);
    });
  });
}

export function saveSnapshot() {
  if (!state.user) return;
  try {
    const payload = {
      savedAt: Date.now(),
      user: state.user,
      activeSpaceId: state.activeSpaceId,
      spaces: state.spaces,
      periods: state.periods,
      expenses: state.expenses,
      shoppingItems: state.shoppingItems,
      frequentProducts: state.frequentProducts,
      tasksAndBills: state.tasksAndBills,
      memosAndUpgrades: state.memosAndUpgrades,
      userColors: state.userColors
    };
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('Failed to save offline snapshot:', err);
  }
}

export function loadSnapshot() {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    if (!snap?.user) return null;

    state.user = snap.user;
    state.activeSpaceId = snap.activeSpaceId || null;
    state.spaces = snap.spaces || [];
    state.periods = snap.periods || [];
    state.expenses = snap.expenses || [];
    state.shoppingItems = snap.shoppingItems || [];
    state.frequentProducts = snap.frequentProducts || [];
    state.tasksAndBills = snap.tasksAndBills || [];
    state.memosAndUpgrades = snap.memosAndUpgrades || [];
    if (snap.userColors) {
      state.userColors = { ...state.userColors, ...snap.userColors };
    }
    return snap;
  } catch {
    return null;
  }
}

export function clearSnapshot() {
  try {
    localStorage.removeItem(SNAPSHOT_KEY);
  } catch {}
}

function readOutbox() {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOutbox(items) {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(items));
  } catch (err) {
    console.warn('Failed to save offline outbox:', err);
  }
}

export function getOutboxCount() {
  return readOutbox().length;
}

/**
 * שומרים רק את המצב הסופי לכל פריט קניות שסומן באופליין.
 * אם הפריט עצמו נוסף באופליין (pending_shop_), מעדכנים אותו ישירות בתור ההוספה.
 */
export function enqueueShopToggle(itemId, isChecked) {
  const key = String(itemId);
  const queue = readOutbox();

  if (key.startsWith('pending_shop_')) {
    const pendingOp = queue.find(op => op.type === 'add_shop_item' && String(op.id) === key);
    if (pendingOp) {
      pendingOp.isChecked = isChecked;
      writeOutbox(queue);
      saveSnapshot();
      renderOfflineBanner();
    }
    return;
  }

  const nextQueue = queue.filter(op => !(op.type === 'toggle_shop' && String(op.itemId) === key));
  nextQueue.push({
    id: `shop_${key}_${Date.now()}`,
    type: 'toggle_shop',
    itemId,
    isChecked,
    createdAt: Date.now()
  });
  writeOutbox(nextQueue);
  renderOfflineBanner();
}

/**
 * הוספת מוצר חדש לרשימת הקניות באופליין + הכנסתו המיידית ל-state.
 */
export function enqueuePendingShopItem(title, department) {
  const tempId = `pending_shop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const optimisticItem = {
    id: tempId,
    title,
    department,
    added_by: state.user?.role || 'tomer',
    is_checked: false,
    created_at: new Date().toISOString(),
    _pendingSync: true
  };
  state.shoppingItems.push(optimisticItem);

  const queue = readOutbox();
  queue.push({
    id: tempId,
    type: 'add_shop_item',
    title,
    department,
    isChecked: false,
    createdAt: Date.now()
  });
  writeOutbox(queue);
  saveSnapshot();
  renderOfflineBanner();
  return optimisticItem;
}

/**
 * הסרת מוצר קניות שממתין לסנכרון מתור האופליין.
 */
export function removePendingShopItem(tempId) {
  const key = String(tempId);
  const queue = readOutbox().filter(op => !(op.type === 'add_shop_item' && String(op.id) === key));
  writeOutbox(queue);
  saveSnapshot();
  renderOfflineBanner();
}

/**
 * שמירת סימון/קידום משימה או חשבון בתור האופליין (שומר רק את המצב האחרון לכל משימה).
 */
export function enqueueTaskUpdate(taskId, update) {
  const key = String(taskId);
  const queue = readOutbox().filter(op => !(op.type === 'task_update' && String(op.taskId) === key));
  queue.push({
    id: `task_${key}_${Date.now()}`,
    type: 'task_update',
    taskId,
    update,
    createdAt: Date.now()
  });
  writeOutbox(queue);
  renderOfflineBanner();
}

/**
 * הוספת הוצאה חדשה לתור האופליין + הכנסתה המיידית ל-state עם סימון ממתין לסנכרון.
 */
export function enqueuePendingExpense(payload) {
  const tempId = `pending_exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const optimisticExpense = {
    ...payload,
    id: tempId,
    period_id: null,
    _pendingSync: true
  };
  state.expenses.unshift(optimisticExpense);

  const queue = readOutbox();
  queue.push({
    id: tempId,
    type: 'add_expense',
    payload,
    createdAt: Date.now()
  });
  writeOutbox(queue);
  saveSnapshot();
  renderOfflineBanner();
  return optimisticExpense;
}

/**
 * שולח את התור ל-Supabase לפי הסדר. מחזיר כמה פעולות סונכרנו.
 */
export async function flushOutbox(handlers) {
  if (!isOnline()) return 0;
  const queue = readOutbox();
  if (!queue.length) {
    renderOfflineBanner();
    return 0;
  }

  const remaining = [];
  let syncedCount = 0;

  for (const op of queue) {
    try {
      if (op.type === 'toggle_shop') {
        await handlers.toggleShoppingItem(op.itemId, op.isChecked);
        syncedCount += 1;
      } else if (op.type === 'add_shop_item') {
        await handlers.addShoppingItem(op.title, op.department, Boolean(op.isChecked));
        syncedCount += 1;
      } else if (op.type === 'task_update') {
        await handlers.saveTaskOrBill(op.update, op.taskId);
        syncedCount += 1;
      } else if (op.type === 'add_expense') {
        await handlers.saveExpense(op.payload, null);
        syncedCount += 1;
      }

    } catch (err) {
      console.warn('Outbox item retry later:', op.id, err);
      remaining.push(op);
    }
  }

  writeOutbox(remaining);
  renderOfflineBanner();
  return syncedCount;
}

/**
 * מעדכן את פס החיווי העדין כשמאבדים קליטה או כשיש פעולות שממתינות לסנכרון.
 */
export function renderOfflineBanner() {
  const el = document.getElementById('offline-banner');
  if (!el) return;

  const online = isOnline();
  const pending = getOutboxCount();

  if (online && pending === 0) {
    el.hidden = true;
    el.textContent = '';
    return;
  }

  el.hidden = false;
  if (!online && pending > 0) {
    el.textContent = `📡 אין קליטה · ${pending} פעולות נשמרו ויסונכרנו כשתחזור הרשת`;
  } else if (!online) {
    el.textContent = '📡 אין קליטה · מציג נתונים שמורים (קניות, משימות והוצאות חדשות יישמרו לתור)';
  } else {
    el.textContent = `⏳ מסנכרן ${pending} פעולות שנשמרו באופליין...`;
  }
}

/**
 * מסירה הוצאה שממתינה לסנכרון מתור האופליין כדי שלא תישלח כשתחזור הרשת.
 */
export function removePendingExpense(tempId) {
  const key = String(tempId);
  const queue = readOutbox().filter(op => !(op.type === 'add_expense' && String(op.id) === key));
  writeOutbox(queue);
  saveSnapshot();
  renderOfflineBanner();
}
