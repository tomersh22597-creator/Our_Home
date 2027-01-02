import { supabase } from './supabaseClient.js';
import { state, getHomeSpace } from './state.js';
import { addDays, addMonths, todayISO, formatShortDate } from './utils.js';
import { isOnline, enqueuePendingShopItem, enqueueShopToggle, enqueuePendingExpense, enqueueTaskUpdate, saveSnapshot } from './offline.js';


const SPLASH_CACHE_KEY = 'our_home_splash_cache_v1';

export function getSplashCache() {
  try {
    const raw = localStorage.getItem(SPLASH_CACHE_KEY);
    return raw ? JSON.parse(raw) : { avatars: {}, colors: {} };
  } catch {
    return { avatars: {}, colors: {} };
  }
}

function updateSplashCache(updater) {
  try {
    const current = getSplashCache();
    updater(current);
    localStorage.setItem(SPLASH_CACHE_KEY, JSON.stringify(current));
  } catch {
    // מתעלמים בשקט במקרה של מצב פרטי או חריגת נפח
  }
}

async function cacheSplashAvatar(role, signedUrl) {
  try {
    const res = await fetch(signedUrl);
    if (!res.ok) return;
    const blob = await res.blob();
    const imgUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = imgUrl;
      });
      const size = 144;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
      updateSplashCache(c => {
        c.avatars = c.avatars || {};
        c.avatars[role] = dataUrl;
      });
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  } catch {
    // לא חוסם את טעינת האפליקציה
  }
}


const TABLE_LOADERS = {
    async allowed_users() {
    const { data, error } = await supabase.from('allowed_users').select('role, display_name, color');
    if (error) throw error;
    (data || []).forEach(u => {
      if (u.role && u.color) state.userColors[u.role] = u.color;
    });
    updateSplashCache(c => {
      c.colors = { ...state.userColors };
    });
  },
  async spaces() {
    const { data, error } = await supabase.from('spaces').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    state.spaces = data || [];
    if (!state.activeSpaceId || !state.spaces.some(s => s.id === state.activeSpaceId)) {
      const home = getHomeSpace();
      if (home) state.activeSpaceId = home.id;
    }
  },
  async settlement_periods() {
    const { data, error } = await supabase.from('settlement_periods').select('*').order('settled_at', { ascending: false });
    if (error) throw error;
    state.periods = data || [];
  },
  async expenses() {
    const { data, error } = await supabase.from('expenses').select('*').order('expense_date', { ascending: false });
    if (error) throw error;
    state.expenses = data || [];
  },
  async shopping_items() {
    const { data, error } = await supabase.from('shopping_items').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    state.shoppingItems = data || [];
  },
  async frequent_products() {
    const { data, error } = await supabase.from('frequent_products').select('*').order('title', { ascending: true });
    if (error) throw error;
    state.frequentProducts = data || [];
  },
  async tasks_and_bills() {
    const { data, error } = await supabase.from('tasks_and_bills').select('*').order('due_date', { ascending: true });
    if (error) throw error;
    state.tasksAndBills = data || [];
  },
  async memos_and_upgrades() {
    const { data, error } = await supabase.from('memos_and_upgrades').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    state.memosAndUpgrades = data || [];
  }
};

/**
 * טעינה ממוקדת של טבלה אחת או יותר במקביל מ-Supabase.
 */
export async function loadTables(tableNames = []) {
  const unique = [...new Set(tableNames)].filter(t => typeof TABLE_LOADERS[t] === 'function');
  if (!unique.length) return;
  await Promise.all(unique.map(t => TABLE_LOADERS[t]()));
  saveSnapshot();
}

/**
 * טעינת כל נתוני הטבלאות מ-Supabase במקביל (ללא טעינה חוזרת של תמונות Storage).
 */
export async function loadAllData() {
  await loadTables(Object.keys(TABLE_LOADERS));
}

/**
 * שליפת קישורים חתומים לתמונות הפולארויד במקביל (נקראת בכניסה ובהעלאת תמונה בלבד).
 */
export async function refreshAvatarUrls() {
  await Promise.all(['tomer', 'meitav'].map(async role => {
    const { data } = await supabase.storage
      .from('avatars')
      .createSignedUrl(`${role}.jpg`, 3600);
    if (data?.signedUrl) {
      state.avatars[role] = data.signedUrl;
      cacheSplashAvatar(role, data.signedUrl);
    }
  }));
}


export async function uploadPolaroidPhoto(role, blob) {
  const { error } = await supabase.storage
    .from('avatars')
    .upload(`${role}.jpg`, blob, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
  await refreshAvatarUrls();
}

/* --- פעולות CRUD לטבלאות --- */
export async function saveExpense(payload, id = null) {
  if (!id && !isOnline()) {
    return enqueuePendingExpense(payload);
  }
  const q = id
    ? supabase.from('expenses').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', id)
    : supabase.from('expenses').insert(payload);
  const { error } = await q;
  if (error) throw error;
}

export async function closeSettlementPeriod(spaceId, title, netTomer) {
  const settledBy = netTomer < -0.5 ? 'tomer' : netTomer > 0.5 ? 'meitav' : 'even';
  const { data: period, error: pErr } = await supabase
    .from('settlement_periods')
    .insert({ space_id: spaceId, title, net_amount_ils: Math.abs(netTomer), settled_by: settledBy })
    .select()
    .single();
  if (pErr) throw pErr;

  const { error: uErr } = await supabase
    .from('expenses')
    .update({ period_id: period.id })
    .eq('space_id', spaceId)
    .is('period_id', null);
  if (uErr) throw uErr;
}

export async function createSpace(payload) {
  const { data, error } = await supabase.from('spaces').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function updateSpace(id, payload) {
  const { error } = await supabase.from('spaces').update(payload).eq('id', id);
  if (error) throw error;
}

/**
 * שמירת רשימת הקטגוריות הדינאמית עבור מרחב ספציפי (הבית / טיול).
 */
export async function updateSpaceCategories(spaceId, categories) {
  const { data, error } = await supabase
    .from('spaces')
    .update({ categories })
    .eq('id', spaceId)
    .select('id, categories');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('העדכון נחסם בהרשאות Supabase (0 שורות עודכנו בטבלת spaces)');
  }
  const space = state.spaces.find(s => String(s.id) === String(spaceId));
  if (space) space.categories = categories;
}

export async function addShoppingItem(title, department, isChecked = false) {
  if (!isOnline()) {
    return enqueuePendingShopItem(title, department);
  }
  const { error } = await supabase.from('shopping_items').insert({
    title,
    department,
    is_checked: isChecked,
    added_by: state.user.role
  });
  if (error) throw error;
}


export async function toggleShoppingItem(id, isChecked) {
  const { data, error } = await supabase
    .from('shopping_items')
    .update({ is_checked: isChecked })
    .eq('id', id)
    .select('id, is_checked');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('העדכון נחסם בהרשאות Supabase (0 שורות עודכנו בטבלת shopping_items)');
  }
}

export async function clearCheckedShoppingItems() {
  const { error } = await supabase.from('shopping_items').delete().eq('is_checked', true);
  if (error) throw error;
}

export async function addFrequentProduct(title, department) {
  const { error } = await supabase.from('frequent_products').insert({ title, department });
  if (error) throw error;
}

export async function saveTaskOrBill(payload, id = null) {
  if (id && !isOnline()) {
    const item = state.tasksAndBills.find(x => String(x.id) === String(id));
    if (item) {
      Object.assign(item, payload, { _pendingSync: true });
    }
    enqueueTaskUpdate(id, payload);
    saveSnapshot();
    return;
  }
  const q = id
    ? supabase.from('tasks_and_bills').update(payload).eq('id', id)
    : supabase.from('tasks_and_bills').insert(payload);
  const { error } = await q;
  if (error) throw error;
}


export async function createMemoOrUpgrade(payload) {
  const { error } = await supabase.from('memos_and_upgrades').insert(payload);
  if (error) throw error;
}

export async function dismissMemoPopup(id) {
  const { error } = await supabase.from('memos_and_upgrades').update({ dismissed_popup: true }).eq('id', id);
  if (error) throw error;
}

export async function deleteRow(table, id) {
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) throw error;
}

/**
 * הרשמה לעדכונים חיים (Realtime) מ-Supabase כדי ששני המכשירים יסתנכרנו אוטומטית.
 */
export function subscribeRealtime(onChangeCallback) {
  const tables = [
    'allowed_users',
    'spaces',
    'settlement_periods',
    'expenses',
    'shopping_items',
    'frequent_products',
    'tasks_and_bills',
    'memos_and_upgrades'
  ];

  const channel = supabase.channel('household-sync');
  tables.forEach(table => {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, payload => {
      onChangeCallback(payload?.table || table);
    });
  });
  channel.subscribe();
}

export const pendingShopLocks = new Set();
export const pendingColorLocks = new Set();
export const pendingTaskLocks = new Set();
export const pendingDeleteLocks = new Set();

const pendingTaskTimers = new Map();

function formatSaveError(err, fallbackMsg) {
  return err?.message?.includes('הרשאות') ? err.message : fallbackMsg;
}

/**
 * שמירת צבע אישי למשתמש עם עדכון מסך מיידי (Optimistic UI).
 */
export async function updateUserColorOptimistic(role, colorHex, renderCallback, onError) {
  if (!['tomer', 'meitav'].includes(role) || !colorHex) return;
  const prevColor = state.userColors[role];
  if (prevColor === colorHex) return;

  state.userColors[role] = colorHex;
    updateSplashCache(c => {
    c.colors = { ...state.userColors };
  });
  pendingColorLocks.add(role);
  if (renderCallback) renderCallback();

  try {
    const { data, error } = await supabase
      .from('allowed_users')
      .update({ color: colorHex })
      .eq('role', role)
      .select('role, color');
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new Error('העדכון נחסם בהרשאות Supabase (0 שורות עודכנו בטבלת allowed_users)');
    }
  } catch (err) {
    console.error('Failed to save user color:', err);
    state.userColors[role] = prevColor;
    if (renderCallback) renderCallback();
    if (onError) onError(formatSaveError(err, 'שגיאה בשמירת הצבע — בדקו חיבור לרשת'));
  } finally {
    setTimeout(() => pendingColorLocks.delete(role), 2000);
  }
}

/**
 * סימון/ביטול פריט בודד עם עדכון מסך מיידי (Optimistic UI) ותמיכה בתור אופליין.
 */
export async function toggleShoppingItemOptimistic(id, renderCallback, onError) {
  const item = state.shoppingItems.find(x => String(x.id) === String(id));
  if (!item) return;

  const nextChecked = !item.is_checked;
  item.is_checked = nextChecked;
  pendingShopLocks.add(String(id));
  if (!isOnline()) item._pendingSync = true;
  if (renderCallback) renderCallback();

  try {
    if (!isOnline()) {
      enqueueShopToggle(id, nextChecked);
      saveSnapshot();
      return;
    }
    await toggleShoppingItem(id, nextChecked);
  } catch (err) {
    console.error('Failed to save shopping item toggle:', err);
    item.is_checked = !nextChecked;
    if (renderCallback) renderCallback();
    if (onError) onError(formatSaveError(err, 'שגיאה בשמירת הסימון — בדקו חיבור לרשת'));
  } finally {
    setTimeout(() => pendingShopLocks.delete(String(id)), 2500);
  }
}

/**
 * בחירת כל הפריטים ברשימה (או ביטול בחירת כולם) בבקשת עדכון אחת בלבד ל-Supabase.
 */
export async function toggleAllShoppingItemsOptimistic(targetChecked, renderCallback, onError) {
  const toUpdate = state.shoppingItems.filter(x => x.is_checked !== targetChecked);
  if (!toUpdate.length) return;

  const prevStates = new Map(toUpdate.map(x => [String(x.id), x.is_checked]));
  const ids = toUpdate.map(x => x.id);

  toUpdate.forEach(x => {
    x.is_checked = targetChecked;
    pendingShopLocks.add(String(x.id));
  });

  if (renderCallback) renderCallback();

  try {
    const { data, error } = await supabase
      .from('shopping_items')
      .update({ is_checked: targetChecked })
      .in('id', ids)
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new Error('העדכון נחסם בהרשאות Supabase (0 שורות עודכנו בטבלת shopping_items)');
    }
  } catch (err) {
    console.error('Failed to save toggle all shopping items:', err);
    toUpdate.forEach(x => { x.is_checked = prevStates.get(String(x.id)); });
    if (renderCallback) renderCallback();
    if (onError) onError(formatSaveError(err, 'שגיאה בשמירת הסימון — בדקו חיבור לרשת'));
  } finally {
    setTimeout(() => ids.forEach(id => pendingShopLocks.delete(String(id))), 2500);
  }
}

/**
 * סימון משימה או חשבון כבוצעו (או קידום תאריך לפריט חוזר) עם עדכון מסך מיידי (Optimistic UI) ואפשרות ביטול.
 */
export async function toggleTaskOptimistic(id, renderCallback, onInfo, onError, onUndoToast = null) {
  const task = state.tasksAndBills.find(x => String(x.id) === String(id));
  if (!task) return;

  const prevDone = task.is_done;
  const prevDueDate = task.due_date;
  const isRecurring = task.recurrence && task.recurrence !== 'none';

  let update;
  if (isRecurring) {
    const baseDate = task.due_date || todayISO();
    const nextDue = task.recurrence === 'weekly'
      ? addDays(baseDate, 7)
      : task.recurrence === 'bimonthly'
        ? addMonths(baseDate, 2)
        : addMonths(baseDate, 1);
    update = { due_date: nextDue, is_done: false };
    task.due_date = nextDue;
    task.is_done = false;
  } else {
    const nextDone = !task.is_done;
    update = { is_done: nextDone };
    task.is_done = nextDone;
  }

  const key = String(id);
  clearTimeout(pendingTaskTimers.get(key));
  pendingTaskLocks.add(key);
  if (!isOnline()) task._pendingSync = true;

  if (renderCallback) renderCallback();

  if (isRecurring) {
    const label = task.item_type === 'bill' ? 'החשבון קודם' : 'המשימה החוזרת קודמה';
    const msg = `${label} ל-${formatShortDate(update.due_date)}`;

    if (onUndoToast) {
      onUndoToast(msg, async () => {
        const revertUpdate = { due_date: prevDueDate, is_done: prevDone };
        task.due_date = prevDueDate;
        task.is_done = prevDone;
        clearTimeout(pendingTaskTimers.get(key));
        pendingTaskLocks.add(key);
        if (!isOnline()) task._pendingSync = true;
        if (renderCallback) renderCallback();

        try {
          if (!isOnline()) {
            enqueueTaskUpdate(id, revertUpdate);
            saveSnapshot();
          } else {
            const { error } = await supabase
              .from('tasks_and_bills')
              .update(revertUpdate)
              .eq('id', id);
            if (error) throw error;
          }
          if (onInfo) onInfo('הקידום בוטל והתאריך שוחזר');
        } catch (err) {
          console.error('Failed to undo recurring task:', err);
          task.due_date = update.due_date;
          task.is_done = update.is_done;
          if (renderCallback) renderCallback();
          if (onError) onError('שגיאה בביטול הקידום — בדקו חיבור לרשת');
        } finally {
          pendingTaskTimers.set(key, setTimeout(() => {
            pendingTaskLocks.delete(key);
            pendingTaskTimers.delete(key);
          }, 2500));
        }
      }, 5000);
    } else if (onInfo) {
      onInfo(msg);
    }
  } else if (task.item_type === 'bill' && onInfo) {
    onInfo('החשבון סומן כשולם');
  }

  try {
    if (!isOnline()) {
      enqueueTaskUpdate(id, update);
      saveSnapshot();
      return;
    }
    const { data, error } = await supabase
      .from('tasks_and_bills')
      .update(update)
      .eq('id', id)
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new Error('העדכון נחסם בהרשאות Supabase (0 שורות עודכנו בטבלת tasks_and_bills)');
    }
  } catch (err) {
    console.error('Failed to save task toggle:', err);
    task.is_done = prevDone;
    task.due_date = prevDueDate;
    if (renderCallback) renderCallback();
    if (onError) onError(formatSaveError(err, 'שגיאה בעדכון המשימה — בדקו חיבור לרשת'));
  } finally {
    pendingTaskTimers.set(key, setTimeout(() => {
      pendingTaskLocks.delete(key);
      pendingTaskTimers.delete(key);
    }, 2500));
  }
}
