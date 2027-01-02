import { isConfigured, supabase, signInWithGoogle, signOut, verifyHouseholdUser } from './supabaseClient.js';
import { state, getActiveSpace, getHomeSpace, applyUserColors } from './state.js';
import { esc, calcNetTomer, todayISO, buildReminders, exportSpaceExpensesCSV, compressImageFile } from './utils.js';
import { isOnline, registerServiceWorker, loadSnapshot, saveSnapshot, clearSnapshot, flushOutbox, removePendingExpense, removePendingShopItem, renderOfflineBanner } from './offline.js';
import * as api from './api.js';
import * as modal from './ui/modal.js';
import { renderOverview } from './ui/overviewView.js';
import { renderMoney } from './ui/moneyView.js';
import { renderShop } from './ui/shopView.js';
import { renderTasks } from './ui/tasksView.js';
import { renderTrips } from './ui/tripsView.js';
import { renderSurprises } from './ui/surprisesView.js';

const TAB_ORDER = ['overview', 'money', 'shop', 'tasks', 'trips', 'surprises'];
const TABLE_TO_STATE_KEY = {
  expenses: 'expenses',
  shopping_items: 'shoppingItems',
  frequent_products: 'frequentProducts',
  tasks_and_bills: 'tasksAndBills',
  memos_and_upgrades: 'memosAndUpgrades',
  spaces: 'spaces'
};

let popupsCheckedOnce = false;
let isProgrammaticScroll = false;
let scrollEndTimer = null;

// ניהול Debounce ומניעת קריאות חופפות בסנכרון Realtime ממוקד לפי טבלה
let realtimeTimer = null;
let isRealtimeSyncing = false;
const pendingRealtimeTables = new Set();

// הגנה ממחיקה בטעות: לחיצה כפולה ("בטוח?") + מחיקה מושהית עם כפתור ביטול ב-Toast
let armedDeleteBtn = null;
let armedDeleteTimer = null;
let pendingDelete = null;

let isManualRefreshing = false;
let ptrInitialized = false;

const mainTrack = () => document.querySelector('.wrap.main-content');
const notifyError = msg => modal.showToast(msg, true);
const getOutboxHandlers = () => ({
  toggleShoppingItem: api.toggleShoppingItem,
  addShoppingItem: api.addShoppingItem,
  saveTaskOrBill: api.saveTaskOrBill,
  saveExpense: api.saveExpense
});

/**
 * מרנדר רק את התצוגות שתלויות בטבלאות שהשתנו, תוך שמירת מיקום הגלילה.
 */
function renderForTables(tables) {
  if (tables.includes('__all__') || tables.includes('spaces') || tables.includes('allowed_users')) {
    renderAppPreserveScroll();
    return;
  }

  const views = new Set();
  let updateBell = false;

  tables.forEach(t => {
    if (t === 'expenses' || t === 'settlement_periods') {
      views.add('overview');
      views.add('money');
      if (t === 'expenses') views.add('trips');
      updateBell = true;
    } else if (t === 'shopping_items') {
      views.add('shop');
      views.add('overview');
    } else if (t === 'frequent_products') {
      views.add('shop');
    } else if (t === 'tasks_and_bills') {
      views.add('tasks');
      views.add('overview');
      updateBell = true;
    } else if (t === 'memos_and_upgrades') {
      views.add('surprises');
    }
  });

  const y = window.scrollY;
  if (views.has('overview')) renderOverview();
  if (views.has('money')) renderMoney();
  if (views.has('shop')) renderShop();
  if (views.has('tasks')) renderTasks();
  if (views.has('trips')) renderTrips();
  if (views.has('surprises')) renderSurprises();
  if (updateBell) syncBellCount();
  window.scrollTo(0, y);
}

/**
 * טוען רק את הטבלאות שהשתנו (כשיש קליטה), שומר צילום מצב מקומי ומרנדר רק את התצוגות הרלוונטיות.
 */
async function syncTables(tables) {
  if (isOnline()) await api.loadTables(tables);
  saveSnapshot();
  renderForTables(tables);
}

/**
 * מתזמן רענון Realtime ממוקד לאחר 300ms של שקט ומונע קריאות חופפות.
 */
function scheduleRealtimeSync(tableName = '__all__') {
  pendingRealtimeTables.add(tableName);
  clearTimeout(realtimeTimer);

  realtimeTimer = setTimeout(async () => {
    if (isRealtimeSyncing) return;

    const batch = Array.from(pendingRealtimeTables);
    pendingRealtimeTables.clear();

    const tablesToSync = batch.filter(t => {
      if (t === 'shopping_items' && api.pendingShopLocks?.size > 0) return false;
      if (t === 'allowed_users' && api.pendingColorLocks?.size > 0) return false;
      if (t === 'tasks_and_bills' && api.pendingTaskLocks?.size > 0) return false;
      if (api.pendingDeleteLocks?.size > 0) {
        const hasTableDel = Array.from(api.pendingDeleteLocks).some(k => k.startsWith(`${t}:`));
        if (hasTableDel) return false;
      }
      return true;
    });

    if (!tablesToSync.length) return;

    isRealtimeSyncing = true;
    try {
      if (tablesToSync.includes('__all__')) {
        await api.loadAllData();
      } else {
        await api.loadTables(tablesToSync);
      }
      renderForTables(tablesToSync);
      modal.checkActiveEditConflict(tablesToSync);
    } catch (err) {
      console.error('Realtime sync failed:', err);
    } finally {
      isRealtimeSyncing = false;
      if (pendingRealtimeTables.size > 0) {
        scheduleRealtimeSync();
      }
    }
  }, 300);
}

/**
 * איפוס מצב "בטוח?" של כפתור מחיקה שדרוך כרגע.
 */
function disarmDeleteBtn() {
  clearTimeout(armedDeleteTimer);
  armedDeleteTimer = null;
  if (armedDeleteBtn) {
    if (armedDeleteBtn.dataset.origHtml !== undefined) {
      armedDeleteBtn.innerHTML = armedDeleteBtn.dataset.origHtml;
      delete armedDeleteBtn.dataset.origHtml;
    }
    delete armedDeleteBtn.dataset.confirmDelete;
    armedDeleteBtn.classList.remove('is-confirm-del');
    armedDeleteBtn = null;
  }
}

/**
 * דריכת כפתור מחיקה לאישור בלחיצה שנייה תוך 3.2 שניות.
 */
function armDeleteBtn(btn) {
  disarmDeleteBtn();
  armedDeleteBtn = btn;
  btn.dataset.origHtml = btn.innerHTML;
  btn.dataset.confirmDelete = '1';
  btn.classList.add('is-confirm-del');
  btn.textContent = 'בטוח?';
  armedDeleteTimer = setTimeout(disarmDeleteBtn, 3200);
}

/**
 * רינדור מלא של האפליקציה תוך שמירת מיקום הגלילה המדויק בדף.
 */
function renderAppPreserveScroll() {
  const y = window.scrollY;
  renderApp();
  window.scrollTo(0, y);
}

/**
 * שליחת מחיקה ממתינה ל-Supabase (נקראת בסיום טיימר הביטול, במחיקה הבאה או ביציאה מהדף).
 */
async function commitPendingDelete() {
  const current = pendingDelete;
  if (!current) return;
  pendingDelete = null;
  clearTimeout(current.timer);

  try {
    await api.deleteRow(current.table, current.id);
    saveSnapshot();
  } catch (err) {
    console.error('Delayed delete failed:', err);
    const list = state[current.stateKey];
    if (Array.isArray(list) && !list.some(x => String(x.id) === String(current.id))) {
      list.splice(Math.min(current.index, list.length), 0, current.item);
    }
    renderAppPreserveScroll();
    notifyError('שגיאה במחיקה — הפריט שוחזר');
  } finally {
    setTimeout(() => api.pendingDeleteLocks?.delete(current.lockKey), 1500);
  }
}

/**
 * ביטול מחיקה ממתינה והחזרת הפריט למקומו המדויק בלי לפנות לשרת.
 */
function undoPendingDelete() {
  const current = pendingDelete;
  if (!current) return;
  pendingDelete = null;
  clearTimeout(current.timer);

  const list = state[current.stateKey];
  if (Array.isArray(list) && !list.some(x => String(x.id) === String(current.id))) {
    list.splice(Math.min(current.index, list.length), 0, current.item);
  }
  api.pendingDeleteLocks?.delete(current.lockKey);
  renderAppPreserveScroll();
  modal.showToast('הפריט שוחזר');
}

/**
 * הסרה אופטימית מיידית מהמסך + Toast עם כפתור "ביטול ↩️" ל-4.5 שניות לפני מחיקה ב-Supabase.
 */
async function scheduleDeleteWithUndo(table, id) {
  if (table === 'expenses' && String(id).startsWith('pending_exp_')) {
    state.expenses = state.expenses.filter(x => String(x.id) !== String(id));
    removePendingExpense(id);
    renderAppPreserveScroll();
    modal.showToast('ההוצאה הוסרה מתור הסנכרון');
    return;
  }

  if (table === 'shopping_items' && String(id).startsWith('pending_shop_')) {
    state.shoppingItems = state.shoppingItems.filter(x => String(x.id) !== String(id));
    removePendingShopItem(id);
    renderAppPreserveScroll();
    modal.showToast('המוצר הוסר מתור הסנכרון');
    return;
  }

  if (pendingDelete) {
    commitPendingDelete();
  }

  const stateKey = TABLE_TO_STATE_KEY[table];
  const list = stateKey ? state[stateKey] : null;
  const index = Array.isArray(list) ? list.findIndex(x => String(x.id) === String(id)) : -1;

  if (index === -1) {
    await api.deleteRow(table, id);
    await syncTables([table]);
    modal.showToast('נמחק');
    return;
  }

  const [item] = list.splice(index, 1);
  const lockKey = `${table}:${id}`;
  api.pendingDeleteLocks?.add(lockKey);

  renderAppPreserveScroll();

  const rawLabel = String(item.title || item.name || 'הפריט').trim();
  const shortLabel = rawLabel.length > 26 ? `${rawLabel.slice(0, 25)}…` : rawLabel;

  const timer = setTimeout(() => {
    commitPendingDelete();
  }, 4500);

  pendingDelete = { table, id, stateKey, item, index, lockKey, timer };
  modal.showUndoToast(`נמחק: "${shortLabel}"`, undoPendingDelete, 4500);
}

/**
 * מדגיש את הטאב הפעיל בסרגל העליון וממרכז אותו אופקית בלבד.
 */
function syncTabBarUI(tabId, centerTab = false) {
  const tabsBar = document.querySelector('.main-tabs');
  if (!tabsBar) return;

  tabsBar.querySelectorAll('button').forEach(btn => {
    btn.classList.toggle('on', btn.dataset.id === tabId);
  });

  if (centerTab) {
    const activeBtn = tabsBar.querySelector(`button[data-id="${tabId}"]`);
    if (activeBtn) {
      const barRect = tabsBar.getBoundingClientRect();
      const btnRect = activeBtn.getBoundingClientRect();
      const offset = (btnRect.left + btnRect.width / 2) - (barRect.left + barRect.width / 2);
      tabsBar.scrollTo({ left: tabsBar.scrollLeft + offset, behavior: 'smooth' });
    }
  }
}

/**
 * משאיר את כל הטאבים גלויים על המסילה ומסמן איזה מהם פתוח לגובה מלא.
 */
function syncActiveViewClass(tabId) {
  document.querySelectorAll('.wrap.main-content > .view').forEach(sec => {
    sec.hidden = false;
    sec.classList.toggle('is-active', sec.id === `view-${tabId}`);
  });
}

/**
 * מסיט את מסילת התוכן לטאב המבוקש.
 */
function scrollTrackToTab(tabId, smooth = true) {
  const track = mainTrack();
  const target = document.getElementById(`view-${tabId}`);
  if (!track || !target) return;

  isProgrammaticScroll = true;
  clearTimeout(scrollEndTimer);

  const trackRect = track.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const nextLeft = track.scrollLeft + (targetRect.left - trackRect.left);

  track.scrollTo({ left: nextLeft, behavior: smooth ? 'smooth' : 'auto' });

  scrollEndTimer = setTimeout(() => {
    isProgrammaticScroll = false;
    syncActiveViewClass(state.activeTab);
  }, smooth ? 450 : 60);
}

/**
 * מעבר טאב מלחיצה על כפתור או התראה.
 */
function switchTab(nextTab) {
  if (!TAB_ORDER.includes(nextTab)) return;
  disarmDeleteBtn();
  modal.closeModal();
  state.activeTab = nextTab;
  syncTabBarUI(nextTab, true);
  syncActiveViewClass(nextTab);
  scrollTrackToTab(nextTab, true);
}

/**
 * עדכון מונה ההתראות בפעמון העליון.
 */
function syncBellCount() {
  const remCount = buildReminders().length;
  const bellDot = document.getElementById('bell-count');
  if (bellDot) {
    bellDot.textContent = remCount;
    bellDot.hidden = remCount === 0;
  }
}

/**
 * רינדור מהיר של רשימת הקניות תוך שמירת מיקום הגלילה המדויק בדף.
 */
function renderShopPreserveScroll() {
  const y = window.scrollY;
  renderShop();
  renderOverview();
  window.scrollTo(0, y);
}

/**
 * רינדור מהיר של טאב המשימות, הסקירה והפעמון תוך שמירת מיקום הגלילה המדויק בדף.
 */
function renderTasksPreserveScroll() {
  const y = window.scrollY;
  renderTasks();
  renderOverview();
  syncBellCount();
  window.scrollTo(0, y);
}

/**
 * האזנה לגלילה האופקית החיה במסילה וסנכרון מיידי של סרגל הטאבים העליון.
 */
function setupCarouselSwipe() {
  const track = mainTrack();
  if (!track) return;

  let rafId = null;

  const getClosestTab = () => {
    const trackLeft = track.getBoundingClientRect().left;
    let closestTab = state.activeTab;
    let minDist = Infinity;

    TAB_ORDER.forEach(tabId => {
      const sec = document.getElementById(`view-${tabId}`);
      if (!sec) return;
      const dist = Math.abs(sec.getBoundingClientRect().left - trackLeft);
      if (dist < minDist) {
        minDist = dist;
        closestTab = tabId;
      }
    });
    return closestTab;
  };

  track.addEventListener('scroll', () => {
    if (isProgrammaticScroll) return;

    if (!rafId) {
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const nextTab = getClosestTab();
        if (nextTab !== state.activeTab) {
          state.activeTab = nextTab;
          syncTabBarUI(nextTab, true);
        }
      });
    }

    clearTimeout(scrollEndTimer);
    scrollEndTimer = setTimeout(() => {
      const settledTab = getClosestTab();
      state.activeTab = settledTab;
      syncTabBarUI(settledTab, true);
      syncActiveViewClass(settledTab);
    }, 140);
  }, { passive: true });

  window.addEventListener('resize', () => {
    if (!document.getElementById('app-shell').hidden) {
      scrollTrackToTab(state.activeTab, false);
    }
  });
}

/**
 * רענון ידני מלא (מכפתור הכותרת או מ-Pull-to-Refresh) עם סנכרון אופליין ושמירת מיקום גלילה.
 */
async function manualRefresh(fromPull = false) {
  if (isManualRefreshing) return;

  const refreshBtn = document.getElementById('refresh-btn');
  const ptr = document.getElementById('ptr-indicator');

  if (!isOnline()) {
    if (ptr) {
      ptr.classList.remove('is-dragging', 'is-ready', 'is-refreshing');
      ptr.style.transform = '';
      ptr.style.opacity = '';
    }
    modal.showToast('אין קליטה כרגע — מציג נתונים שמורים', true);
    return;
  }

  isManualRefreshing = true;
  if (refreshBtn) refreshBtn.classList.add('is-spinning');
  if (fromPull && ptr) {
    ptr.classList.remove('is-dragging', 'is-ready');
    ptr.classList.add('is-refreshing');
    ptr.style.transform = '';
    ptr.style.opacity = '';
  }

  try {
    const synced = await flushOutbox(getOutboxHandlers());
    await Promise.all([
      api.loadAllData(),
      api.refreshAvatarUrls()
    ]);
    saveSnapshot();
    renderAppPreserveScroll();
    if (navigator.vibrate) navigator.vibrate(15);
    modal.showToast(synced > 0 ? `סונכרנו ${synced} פעולות והנתונים עודכנו` : 'הנתונים מעודכנים');
  } catch (err) {
    console.error('Manual refresh failed:', err);
    notifyError('שגיאה ברענון — בדקו חיבור לרשת');
  } finally {
    isManualRefreshing = false;
    if (refreshBtn) refreshBtn.classList.remove('is-spinning');
    if (ptr) {
      ptr.classList.remove('is-refreshing', 'is-ready', 'is-dragging');
      ptr.style.transform = '';
      ptr.style.opacity = '';
    }
  }
}

/**
 * Pull-to-Refresh עדין למובייל עם נעילת זווית שלא מפריעה ל-Swipe בין הטאבים.
 */
function setupPullToRefresh() {
  if (ptrInitialized) return;
  ptrInitialized = true;

  const ptr = document.getElementById('ptr-indicator');
  const icon = ptr?.querySelector('.ptr-icon');
  if (!ptr || !icon) return;

  const THRESHOLD = 58;
  const MAX_PULL = 84;

  let startX = 0;
  let startY = 0;
  let tracking = false;
  let active = false;
  let pullDist = 0;

  const resetPtr = () => {
    tracking = false;
    active = false;
    pullDist = 0;
    ptr.classList.remove('is-dragging', 'is-ready');
    ptr.style.transform = '';
    ptr.style.opacity = '';
    icon.style.transform = '';
  };

  window.addEventListener('touchstart', e => {
    if (
      isManualRefreshing ||
      e.touches.length !== 1 ||
      document.getElementById('app-shell')?.hidden ||
      document.body.classList.contains('modal-open') ||
      window.scrollY > 2
    ) {
      tracking = false;
      return;
    }
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    tracking = true;
    active = false;
    pullDist = 0;
  }, { passive: true });

  window.addEventListener('touchmove', e => {
    if (!tracking || isManualRefreshing) return;
    if (window.scrollY > 2) {
      resetPtr();
      return;
    }

    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;

    if (!active) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      // אם התנועה אופקית או כלפי מעלה — משחררים מיד לטובת גלילה / Swipe בין טאבים
      if (dy <= 0 || Math.abs(dx) * 1.4 > dy) {
        tracking = false;
        return;
      }
      active = true;
      ptr.classList.add('is-dragging');
    }

    pullDist = Math.min(MAX_PULL, Math.max(0, dy * 0.45));
    const progress = Math.min(1, pullDist / THRESHOLD);

    ptr.style.opacity = String(Math.min(1, progress * 1.3));
    ptr.style.transform = `translate(-50%, ${Math.round(pullDist - 48)}px)`;
    icon.style.transform = `rotate(${Math.round(progress * 270)}deg)`;
    ptr.classList.toggle('is-ready', pullDist >= THRESHOLD);
  }, { passive: true });

  window.addEventListener('touchend', () => {
    if (!active) {
      tracking = false;
      return;
    }
    const shouldRefresh = pullDist >= THRESHOLD;
    icon.style.transform = '';
    if (shouldRefresh) {
      tracking = false;
      active = false;
      pullDist = 0;
      manualRefresh(true);
    } else {
      resetPtr();
    }
  }, { passive: true });

  window.addEventListener('touchcancel', resetPtr, { passive: true });
}

/**
 * רינדור מרכזי של הכותרת, המרחבים וכל 6 התצוגות שעל המסילה.
 */
function renderApp() {
  applyUserColors();
  const activeSpace = getActiveSpace();
  document.body.classList.toggle('space-trip', activeSpace && !activeSpace.is_home);
  const themeColor = getComputedStyle(document.body).getPropertyValue('--theme-main').trim();
if (themeColor) {
  document.documentElement.style.backgroundColor = themeColor;
  document.body.style.backgroundColor = themeColor;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor);
}


  document.getElementById('today-line').textContent =
    new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
  document.getElementById('hello-title').textContent = `הגיליון של ${state.user.display_name}`;
  document.getElementById('user-badge').textContent = `מחובר: ${state.user.display_name}`;

  syncBellCount();
  renderOfflineBanner();

  const visibleSpaces = state.spaces.filter(s => s.is_home || !s.is_archived);
  document.getElementById('spaces-list').innerHTML = visibleSpaces.map(s => `
    <button class="space-chip ${s.id === activeSpace?.id ? 'on' : ''}" data-action="switch-space" data-id="${s.id}">
      ${esc(s.icon || '🏠')} ${esc(s.name)}
    </button>
  `).join('');

  syncTabBarUI(state.activeTab);
  syncActiveViewClass(state.activeTab);

  renderOverview();
  renderMoney();
  renderShop();
  renderTasks();
  renderTrips();
  renderSurprises();
}

/**
 * בדיקה אם יש פתק ממו או שדרוג שממתין לקפוץ למשתמש המחובר.
 */
function checkPendingPopups() {
  if (popupsCheckedOnce || !state.user) return;
  popupsCheckedOnce = true;

  const today = todayISO();
  const home = getHomeSpace();
  const homeNet = home
    ? calcNetTomer(state.expenses.filter(e => e.space_id === home.id && !e.period_id))
    : 0;

  const pendingMemo = state.memosAndUpgrades.find(m => {
    if (m.target_user !== state.user.role || m.dismissed_popup) return false;
    if (m.release_condition === 'on_date') return (m.release_date || '') <= today;
    if (m.release_condition === 'on_zero_balance') return Math.abs(homeNet) < 0.5;
    return true;
  });

  if (pendingMemo) {
    modal.openSurprisePopupModal(pendingMemo, () => syncTables(['memos_and_upgrades']));
  }
}

/**
 * ניהול מרוכז של כל לחיצות הכפתורים באפליקציה.
 */
async function handleAction(action, id, dataset, btn) {
  switch (action) {
    case 'close':
      return modal.closeModal();
    case 'tab':
      return switchTab(id);
    case 'switch-space':
      state.activeSpaceId = id;
      saveSnapshot();
      return renderApp();
    case 'switch-space-money':
      state.activeSpaceId = id;
      saveSnapshot();
      renderApp();
      return switchTab('money');
    case 'logout':
      await commitPendingDelete();
      clearSnapshot();
      await signOut();
      window.location.reload();
      return;
    case 'bell':
      return modal.openRemindersModal();
    case 'manual-refresh':
      return manualRefresh(false);
    case 'view-category':
      return modal.openCategoryExpensesModal(id, dataset.month || null);
    case 'open-polaroid':
      return modal.openPolaroidModal(id);
    case 'upload-photo': {
      const inp = document.getElementById('photo-file');
      inp.dataset.role = id;
      inp.click();
      return;
    }
    case 'set-user-color':
      return api.updateUserColorOptimistic(id, dataset.color, renderApp, notifyError);
    case 'add-expense':
      return modal.openExpenseModal({}, null, () => syncTables(['expenses']));
    case 'edit-expense': {
      const exp = state.expenses.find(e => String(e.id) === String(id));
      if (exp) modal.openExpenseModal({}, exp, () => syncTables(['expenses']));
      return;
    }
    case 'reset-period': {
      const space = getActiveSpace();
      const net = calcNetTomer(state.expenses.filter(e => e.space_id === space.id && !e.period_id));
      return modal.openResetPeriodModal(space.id, net, () => syncTables(['expenses', 'settlement_periods']));
    }
    case 'export-csv': {
      const space = getActiveSpace();
      const exps = state.expenses.filter(e => e.space_id === space.id);
      return exportSpaceExpensesCSV(space.name, exps);
    }
    case 'toggle-shop':
      return api.toggleShoppingItemOptimistic(id, renderShopPreserveScroll, notifyError);
    case 'toggle-all-shop':
      return api.toggleAllShoppingItemsOptimistic(dataset.target === '1', renderShopPreserveScroll, notifyError);
    case 'finish-shop': {
      await api.clearCheckedShoppingItems();
      await syncTables(['shopping_items']);
      return modal.openExpenseModal({ title: 'קניות סופר', category: 'סופר' }, null, () => syncTables(['expenses']));
    }
    case 'quick-add-prod': {
      const prod = state.frequentProducts.find(p => String(p.id) === String(id));
      if (!prod) return;
      await api.addShoppingItem(prod.title, prod.department);
      await syncTables(['shopping_items']);
      modal.showToast(`${prod.title} נוסף לרשימה`);
      return;
    }
    case 'new-frequent-prod':
      return modal.openNewProductModal(() => syncTables(['frequent_products']));
    case 'add-task':
      return modal.openTaskBillModal('task', null, () => syncTables(['tasks_and_bills']));
    case 'add-bill':
      return modal.openTaskBillModal('bill', null, () => syncTables(['tasks_and_bills']));
    case 'edit-task-bill': {
      const item = state.tasksAndBills.find(i => String(i.id) === String(id));
      if (item) {
        modal.openTaskBillModal(item.item_type, item, () => syncTables(['tasks_and_bills']));
      }
      return;
    }
    case 'filter-tasks':
      state.taskFilter = id;
      return renderApp();
    case 'toggle-task':
      return api.toggleTaskOptimistic(id, renderTasksPreserveScroll, modal.showToast, notifyError, modal.showUndoToast);
    case 'pay-bill': {
      const bill = state.tasksAndBills.find(b => String(b.id) === String(id));
      if (!bill) return;
      const autoCategory = /שכירות|שכ["״']ד|שכר דירה/.test(bill.title || '') ? 'שכירות' : 'חשבונות';
      return modal.openExpenseModal(
        {
          title: bill.title,
          amount: bill.estimated_amount_ils || '',
          category: autoCategory,
          paid_by: bill.assigned_to || state.user.role
        },
        null,
        async () => {
          await api.toggleTaskOptimistic(bill.id, renderTasksPreserveScroll, null, notifyError);
          await syncTables(['expenses', 'tasks_and_bills']);
        }
      );
    }
    case 'add-trip':
      return modal.openTripModal(() => syncTables(['spaces']));
    case 'toggle-archive-trip': {
      const trip = state.spaces.find(s => String(s.id) === String(id));
      if (!trip) return;
      await api.updateSpace(id, { is_archived: !trip.is_archived });
      return syncTables(['spaces']);
    }
    case 'new-surprise':
      return modal.openSurpriseFormModal(() => syncTables(['memos_and_upgrades']));
    case 'delete-row': {
      if (btn && btn.dataset.confirmDelete !== '1') {
        armDeleteBtn(btn);
        return;
      }
      disarmDeleteBtn();
      return scheduleDeleteWithUndo(dataset.table, id);
    }
  }
}

/**
 * מציג מיד את תמונות הפולארויד והצבעים השמורים במסך הפתיחה עוד לפני תשובת השרת.
 */
function hydrateAuthScreen() {
  const authScreen = document.getElementById('auth-screen');
  if (!authScreen) return;
  const cache = api.getSplashCache();

  if (cache.colors?.tomer) authScreen.style.setProperty('--tomer-color', cache.colors.tomer);
  if (cache.colors?.meitav) authScreen.style.setProperty('--meitav-color', cache.colors.meitav);

  ['tomer', 'meitav'].forEach(role => {
    const el = document.getElementById(`auth-avatar-${role}`);
    const dataUrl = cache.avatars?.[role];
    if (el && dataUrl) {
      el.style.backgroundImage = `url('${dataUrl}')`;
      el.textContent = '';
    }
  });
}

function setAuthLoadingUI(isLoading) {
  const authScreen = document.getElementById('auth-screen');
  const loaderEl = document.getElementById('auth-loader');
  if (authScreen) authScreen.classList.toggle('is-loading', isLoading);
  if (loaderEl) loaderEl.hidden = !isLoading;
}

/**
 * אתחול ראשוני: אימות מול Google ו-Supabase, עם נפילה לצילום מצב מקומי כשאין קליטה.
 */
async function bootstrap() {
  registerServiceWorker();
  hydrateAuthScreen();
  setAuthLoadingUI(true);
  renderOfflineBanner();

  const statusEl = document.getElementById('auth-status');
  const loginBtn = document.getElementById('google-login-btn');
  const errorEl = document.getElementById('auth-error');

  if (!isConfigured) {
    setAuthLoadingUI(false);
    statusEl.hidden = true;
    errorEl.hidden = false;
    errorEl.textContent = 'יש להדביק את מפתח ה-Publishable של Supabase בתוך הקובץ js/config.js.';
    return;
  }

  loginBtn.onclick = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      errorEl.hidden = false;
      errorEl.textContent = err.message;
    }
  };

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    const snap = loadSnapshot();
    if (snap && !isOnline()) {
      document.getElementById('auth-screen').hidden = true;
      document.getElementById('app-shell').hidden = false;
      renderApp();
      setupCarouselSwipe();
      setupPullToRefresh();
      scrollTrackToTab(state.activeTab, false);
      renderOfflineBanner();
      return;
    }
    setAuthLoadingUI(false);
    statusEl.textContent = 'ממתין להתחברות שלך כדי לפתוח את הגיליון:';
    loginBtn.hidden = false;
    return;
  }

  statusEl.textContent = 'מאמת הרשאות גישה...';
  let householdUser = null;
  if (isOnline()) {
    householdUser = await verifyHouseholdUser(session);
  }
  if (!householdUser) {
    const snap = loadSnapshot();
    if (snap && !isOnline()) {
      document.getElementById('auth-screen').hidden = true;
      document.getElementById('app-shell').hidden = false;
      renderApp();
      setupCarouselSwipe();
      setupPullToRefresh();
      scrollTrackToTab(state.activeTab, false);
      renderOfflineBanner();
      return;
    }
    setAuthLoadingUI(false);
    statusEl.hidden = true;
    loginBtn.hidden = false;
    errorEl.hidden = false;
    errorEl.textContent = 'חשבון Google זה אינו מופיע ברשימת המורשים של הבית.';
    return;
  }

  state.user = householdUser;
  if (isOnline()) {
    statusEl.textContent = 'טוען את הבית...';
    const synced = await flushOutbox(getOutboxHandlers());
    await Promise.all([
      api.loadAllData(),
      api.refreshAvatarUrls()
    ]);
    if (synced > 0) modal.showToast(`סונכרנו ${synced} פעולות מהאופליין`);
  } else {
    loadSnapshot();
  }

  // מעבר ממסך ההתחברות לאפליקציה הפעילה
  document.getElementById('auth-screen').hidden = true;
  document.getElementById('app-shell').hidden = false;
  renderApp();
  setupCarouselSwipe();
  setupPullToRefresh();
  scrollTrackToTab(state.activeTab, false);
  checkPendingPopups();

  // חיבור לסנכרון חי ממוקד לפי טבלה עם Debounce והגנה מקריאות חופפות
  api.subscribeRealtime(scheduleRealtimeSync);
}

// מאזיני אירועים גלובליים
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if (armedDeleteBtn && btn !== armedDeleteBtn) {
    disarmDeleteBtn();
  }
  if (!btn || btn.disabled) return;
  Promise.resolve(handleAction(btn.dataset.action, btn.dataset.id, btn.dataset, btn)).catch(err => {
    console.error('Action failed:', err);
    notifyError('הפעולה נכשלה — בדקו חיבור לרשת');
  });
});

// אם יוצאים מהאפליקציה בזמן טיימר של מחיקה — משלימים אותה מיד כדי שלא תלך לאיבוד
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && pendingDelete) {
    commitPendingDelete();
  }
});
window.addEventListener('pagehide', () => {
  if (pendingDelete) commitPendingDelete();
});

window.addEventListener('offline', () => {
  renderOfflineBanner();
});

window.addEventListener('online', async () => {
  renderOfflineBanner();
  if (!state.user) return;
  try {
    const synced = await flushOutbox(getOutboxHandlers());
    await api.loadAllData();
    saveSnapshot();
    renderAppPreserveScroll();
    if (synced > 0) modal.showToast(`סונכרנו ${synced} פעולות מהאופליין`);
  } catch (err) {
    console.warn('Online sync failed:', err);
  } finally {
    renderOfflineBanner();
  }
});

document.addEventListener('submit', async e => {
  if (e.target.id !== 'shop-add-form') return;
  e.preventDefault();
  const fd = new FormData(e.target);
  const title = fd.get('title').trim();
  if (!title) return;
  try {
    await api.addShoppingItem(title, fd.get('department'));
    e.target.reset();
    await syncTables(['shopping_items']);
  } catch (err) {
    console.error('Add shopping item failed:', err);
    notifyError('לא הצלחנו להוסיף את המוצר — בדקו חיבור לרשת');
  }
});

document.getElementById('photo-file').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  const role = e.target.dataset.role;
  modal.showToast('מעלה תמונה לענן...');
  const blob = await compressImageFile(file);
  e.target.value = '';
  if (!blob) return notifyError('לא הצלחנו לעבד את התמונה');
  try {
    await api.uploadPolaroidPhoto(role, blob);
    renderApp();
    const preview = document.getElementById('polaroid-modal-preview');
    if (preview && preview.dataset.role === role && state.avatars?.[role]) {
      preview.style.backgroundImage = `url('${state.avatars[role]}')`;
      preview.textContent = '';
    }
    modal.showToast('תמונת הפולארויד עודכנה לשניכם!');
  } catch (err) {
    console.error('Photo upload failed:', err);
    notifyError('שגיאה בהעלאת התמונה — בדקו חיבור לרשת');
  }
});

bootstrap();
