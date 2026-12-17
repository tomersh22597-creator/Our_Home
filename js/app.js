import { isConfigured, supabase, signInWithGoogle, signOut, verifyHouseholdUser } from './supabaseClient.js';
import { state, getActiveSpace, getHomeSpace, applyUserColors } from './state.js';
import { esc, calcNetTomer, addDays, addMonths, todayISO, buildReminders, exportSpaceExpensesCSV, compressImageFile } from './utils.js';
import * as api from './api.js';
import * as modal from './ui/modal.js';
import { renderOverview } from './ui/overviewView.js';
import { renderMoney } from './ui/moneyView.js';
import { renderShop } from './ui/shopView.js';
import { renderTasks } from './ui/tasksView.js';
import { renderTrips } from './ui/tripsView.js';
import { renderSurprises } from './ui/surprisesView.js';

const TAB_ORDER = ['overview', 'money', 'shop', 'tasks', 'trips', 'surprises'];
let popupsCheckedOnce = false;

/**
 * מעבר מרכזי בין טאבים (מלחיצה או מהחלקה) כולל מרכוז בסרגל העליון ואנימציה.
 */
function switchTab(nextTab, slideDir = null) {
  if (!TAB_ORDER.includes(nextTab)) return;
  modal.closeModal();
  if (nextTab === state.activeTab) return;

  state.activeTab = nextTab;
  renderApp();

  const activeBtn = document.querySelector(`.main-tabs button[data-id="${nextTab}"]`);
  if (activeBtn) {
    activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  if (slideDir) {
    const viewEl = document.getElementById(`view-${nextTab}`);
    if (viewEl) {
      viewEl.classList.remove('slide-from-left', 'slide-from-right');
      void viewEl.offsetWidth;
      viewEl.classList.add(slideDir === 'left' ? 'slide-from-left' : 'slide-from-right');
    }
  }
}

/**
 * רינדור מרכזי של הכותרת, המרחבים והטאב הפעיל.
 */
function renderApp() {
  applyUserColors();
  const activeSpace = getActiveSpace();
  document.body.classList.toggle('space-trip', activeSpace && !activeSpace.is_home);

  document.getElementById('today-line').textContent =
    new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
  document.getElementById('hello-title').textContent = `הגיליון של ${state.user.display_name}`;
  document.getElementById('user-badge').textContent = `מחובר: ${state.user.display_name}`;

  const remCount = buildReminders().length;
  const bellDot = document.getElementById('bell-count');
  bellDot.textContent = remCount;
  bellDot.hidden = remCount === 0;

  // רינדור רשימת מרחבים פעילים בראש המסך
  const visibleSpaces = state.spaces.filter(s => s.is_home || !s.is_archived);
  document.getElementById('spaces-list').innerHTML = visibleSpaces.map(s => `
    <button class="space-chip ${s.id === activeSpace?.id ? 'on' : ''}" data-action="switch-space" data-id="${s.id}">
      ${esc(s.icon || '🏠')} ${esc(s.name)}
    </button>
  `).join('');

  // סימון טאב פעיל והצגת התצוגה המתאימה
  document.querySelectorAll('.main-tabs button').forEach(btn => {
    btn.classList.toggle('on', btn.dataset.id === state.activeTab);
  });
  document.querySelectorAll('.view').forEach(sec => {
    sec.hidden = sec.id !== `view-${state.activeTab}`;
  });

  const viewMap = {
    overview: renderOverview,
    money: renderMoney,
    shop: renderShop,
    tasks: renderTasks,
    trips: renderTrips,
    surprises: renderSurprises
  };
  viewMap[state.activeTab]();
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
    modal.openSurprisePopupModal(pendingMemo, async () => {
      await api.loadAllData();
      renderApp();
    });
  }
}

/**
 * ניהול מרוכז של כל לחיצות הכפתורים באפליקציה.
 */
async function handleAction(action, id, dataset) {
  switch (action) {
    case 'close':
      return modal.closeModal();
    case 'tab':
      return switchTab(id);
    case 'switch-space':
      state.activeSpaceId = id;
      return renderApp();
    case 'switch-space-money':
      state.activeSpaceId = id;
      state.activeTab = 'money';
      return renderApp();
    case 'logout':
      await signOut();
      window.location.reload();
      return;
    case 'bell':
      return modal.openRemindersModal();
    case 'upload-photo': {
      const inp = document.getElementById('photo-file');
      inp.dataset.role = id;
      inp.click();
      return;
    }
    case 'set-user-color':
      return api.updateUserColorOptimistic(id, dataset.color, renderApp);
    case 'add-expense':
      return modal.openExpenseModal({}, null, async () => { await api.loadAllData(); renderApp(); });
    case 'edit-expense': {
      const exp = state.expenses.find(e => e.id === id);
      if (exp) modal.openExpenseModal({}, exp, async () => { await api.loadAllData(); renderApp(); });
      return;
    }
    case 'reset-period': {
      const space = getActiveSpace();
      const net = calcNetTomer(state.expenses.filter(e => e.space_id === space.id && !e.period_id));
      return modal.openResetPeriodModal(space.id, net, async () => { await api.loadAllData(); renderApp(); });
    }
    case 'export-csv': {
      const space = getActiveSpace();
      const exps = state.expenses.filter(e => e.space_id === space.id);
      return exportSpaceExpensesCSV(space.name, exps);
    }
    case 'toggle-shop':
      return api.toggleShoppingItemOptimistic(id, renderApp);
    case 'toggle-all-shop':
      return api.toggleAllShoppingItemsOptimistic(dataset.target === '1', renderApp);
    case 'finish-shop': {
      await api.clearCheckedShoppingItems();
      await api.loadAllData();
      renderApp();
      return modal.openExpenseModal({ title: 'קניות סופר', category: 'סופר' }, null, async () => {
        await api.loadAllData();
        renderApp();
      });
    }
    case 'quick-add-prod': {
      const prod = state.frequentProducts.find(p => p.id === id);
      if (!prod) return;
      await api.addShoppingItem(prod.title, prod.department);
      await api.loadAllData();
      modal.showToast(`${prod.title} נוסף לרשימה`);
      return renderApp();
    }
    case 'new-frequent-prod':
      return modal.openNewProductModal(async () => { await api.loadAllData(); renderApp(); });
    case 'add-task':
      return modal.openTaskBillModal('task', null, async () => { await api.loadAllData(); renderApp(); });
    case 'add-bill':
      return modal.openTaskBillModal('bill', null, async () => { await api.loadAllData(); renderApp(); });
    case 'filter-tasks':
      state.taskFilter = id;
      return renderApp();
    case 'toggle-task': {
      const t = state.tasksAndBills.find(i => i.id === id);
      if (!t) return;
      const update = t.recurrence !== 'none'
        ? { due_date: t.recurrence === 'weekly' ? addDays(t.due_date || todayISO(), 7) : addMonths(t.due_date || todayISO(), 1) }
        : { is_done: !t.is_done };
      await api.saveTaskOrBill(update, id);
      await api.loadAllData();
      return renderApp();
    }
    case 'pay-bill': {
      const bill = state.tasksAndBills.find(b => b.id === id);
      if (!bill) return;
      return modal.openExpenseModal(
        { title: bill.title, amount: bill.estimated_amount_ils || '', category: 'חשבונות', paid_by: bill.assigned_to === 'both' ? state.user.role : bill.assigned_to },
        null,
        async () => {
          const nextUpdate = bill.recurrence === 'monthly'
            ? { due_date: addMonths(bill.due_date || todayISO(), 1) }
            : bill.recurrence === 'bimonthly'
              ? { due_date: addMonths(bill.due_date || todayISO(), 2) }
              : { is_done: true };
          await api.saveTaskOrBill(nextUpdate, bill.id);
          await api.loadAllData();
          renderApp();
        }
      );
    }
    case 'add-trip':
      return modal.openTripModal(async () => { await api.loadAllData(); renderApp(); });
    case 'toggle-archive-trip': {
      const trip = state.spaces.find(s => s.id === id);
      if (!trip) return;
      await api.updateSpace(id, { is_archived: !trip.is_archived });
      await api.loadAllData();
      return renderApp();
    }
    case 'new-surprise':
      return modal.openSurpriseFormModal(async () => { await api.loadAllData(); renderApp(); });
    case 'delete-row':
      await api.deleteRow(dataset.table, id);
      await api.loadAllData();
      modal.showToast('נמחק');
      return renderApp();
  }
}

/**
 * אתחול ראשוני: אימות מול Google ו-Supabase ורק אז חשיפת האפליקציה.
 */
async function bootstrap() {
  const statusEl = document.getElementById('auth-status');
  const loginBtn = document.getElementById('google-login-btn');
  const errorEl = document.getElementById('auth-error');

  if (!isConfigured) {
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
    statusEl.textContent = 'ממתין להתחברות שלך כדי לפתוח את הגיליון:';
    loginBtn.hidden = false;
    return;
  }

  statusEl.textContent = 'מאמת הרשאות גישה...';
  const householdUser = await verifyHouseholdUser(session);
  if (!householdUser) {
    statusEl.hidden = true;
    loginBtn.hidden = false;
    errorEl.hidden = false;
    errorEl.textContent = 'חשבון Google זה אינו מופיע ברשימת המורשים של הבית.';
    return;
  }

  state.user = householdUser;
  await api.loadAllData();

  // מעבר ממסך ההתחברות לאפליקציה הפעילה
  document.getElementById('auth-screen').hidden = true;
  document.getElementById('app-shell').hidden = false;
  renderApp();
  checkPendingPopups();

  // חיבור לסנכרון חי בין המכשירים (מוגן מפני דריסה בזמן לחיצות מהירות)
  api.subscribeRealtime(async () => {
    if (api.pendingShopLocks?.size > 0 || api.pendingColorLocks?.size > 0) return;
    await api.loadAllData();
    renderApp();
  });
}

// מאזיני אירועים גלובליים
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if (btn && !btn.disabled) handleAction(btn.dataset.action, btn.dataset.id, btn.dataset);
});

document.addEventListener('submit', async e => {
  if (e.target.id !== 'shop-add-form') return;
  e.preventDefault();
  const fd = new FormData(e.target);
  const title = fd.get('title').trim();
  if (!title) return;
  await api.addShoppingItem(title, fd.get('department'));
  e.target.reset();
  await api.loadAllData();
  renderApp();
});

document.getElementById('photo-file').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  const role = e.target.dataset.role;
  modal.showToast('מעלה תמונה לענן...');
  const blob = await compressImageFile(file);
  e.target.value = '';
  if (!blob) return modal.showToast('לא הצלחנו לעבד את התמונה', true);
  await api.uploadPolaroidPhoto(role, blob);
  renderApp();
  modal.showToast('תמונת הפולארויד עודכנה לשניכם!');
});

// מעבר בין טאבים בהחלקה אופקית (Swipe) במובייל — מותאם ל-RTL ול-iOS
let swipeStart = null;

document.addEventListener('touchstart', e => {
  if (e.touches.length !== 1) return;
  if (document.getElementById('app-shell').hidden) return;
  if (!document.getElementById('modal').hidden) return;
  if (e.target.closest('input, textarea, select, .spaces-bar, .main-tabs')) return;

  const t = e.touches[0];
  if (t.clientX < 24 || t.clientX > window.innerWidth - 24) return;

  swipeStart = { x: t.clientX, y: t.clientY, time: Date.now() };
}, { passive: true });

document.addEventListener('touchend', e => {
  if (!swipeStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - swipeStart.x;
  const dy = t.clientY - swipeStart.y;
  const dt = Date.now() - swipeStart.time;
  swipeStart = null;

  if (dt > 600 || Math.abs(dx) < 65 || Math.abs(dx) < Math.abs(dy) * 1.6) return;

  const idx = TAB_ORDER.indexOf(state.activeTab);
  if (idx === -1) return;

  // ב-RTL החלקה ימינה (dx > 0) מושכת את הטאב הבא משמאל
  const step = dx > 0 ? 1 : -1;
  const nextIdx = idx + step;
  if (nextIdx < 0 || nextIdx >= TAB_ORDER.length) return;

  switchTab(TAB_ORDER[nextIdx], dx > 0 ? 'left' : 'right');
}, { passive: true });

bootstrap();