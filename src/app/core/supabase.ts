import { SupabaseClient, createClient } from '@supabase/supabase-js';

/**
 * مفاتيح مشروع سوبابيز (بريسكي).
 * المفتاح المنشور (publishable) آمن إنه يبقى في المتصفح، والحماية الحقيقية
 * في RLS اللي في supabase/migrations/0001_init.sql.
 * مفتاح الـ secret/service_role مش موجود هنا ومش محتاجينه في الواجهة.
 */
export const SUPABASE_CONFIG = {
  url: 'https://omhrxzyjsqahbikeszag.supabase.co',
  anonKey: 'sb_publishable_5E3Ba6ydhuXACkHAjyUa0g_zQeTO5wy',
};

export const supabaseReady = !!SUPABASE_CONFIG.url && !!SUPABASE_CONFIG.anonKey;

export const supabase: SupabaseClient | null = supabaseReady
  ? createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey)
  : null;
