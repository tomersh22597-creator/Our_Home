import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_CONFIG } from './config.js';

export const isConfigured =
  SUPABASE_CONFIG.url.startsWith('https://') &&
  !SUPABASE_CONFIG.publishableKey.includes('PASTE_YOUR');

export const supabase = isConfigured
  ? createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.publishableKey)
  : null;

/**
 * התחברות דרך חשבון Google וחזרה לכתובת המדויקת של האפליקציה.
 */
export async function signInWithGoogle() {
  if (!supabase) throw new Error('חסר מפתח Publishable של Supabase בקובץ js/config.js');
  const redirectUrl = window.location.origin + window.location.pathname;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: redirectUrl }
  });
  if (error) throw error;
}

/**
 * התנתקות מהמערכת.
 */
export async function signOut() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

/**
 * אימות המשתמש המחובר מול טבלת allowed_users ב-Supabase.
 */
export async function verifyHouseholdUser(session) {
  if (!session?.user?.email) return null;
  const email = session.user.email.toLowerCase();

  const { data, error } = await supabase
    .from('allowed_users')
    .select('email, role, display_name')
    .ilike('email', email)
    .maybeSingle();

  if (error || !data) {
    await signOut();
    return null;
  }
  return data;
}