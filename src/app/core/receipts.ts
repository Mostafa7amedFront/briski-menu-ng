import { supabase } from './supabase';

/** بيرفع صورة الإيصال على الباكت ويرجّع مسارها. */
export async function putReceipt(file: File): Promise<{ path: string | null; error: string | null }> {
  if (!supabase) return { path: null, error: 'مفيش اتصال' };
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const uid = (globalThis.crypto as any)?.randomUUID?.() ?? String(Date.now());
  const path = `pending/${uid}.${ext}`;
  const up = await supabase.storage.from('receipts').upload(path, file, { contentType: file.type || 'image/jpeg' });
  if (up.error) return { path: null, error: up.error.message };
  return { path, error: null };
}

/** بيربط الإيصال اللي اترفع بالطلب. */
export async function attachReceipt(orderId: string, path: string, amount?: number): Promise<string | null> {
  if (!supabase) return 'مفيش اتصال';
  const amt = Number(amount || 0);
  const { data, error } = await supabase.rpc('attach_receipt', {
    p_order: orderId,
    p_path: path,
    p_amount: Number.isFinite(amt) && amt > 0 ? amt : null,
  });
  if (error || data === false) return 'مقدرناش نربط الإيصال بالطلب';
  return null;
}

/**
 * رفع صورة إيصال التحويل وربطها بالطلب في خطوة واحدة.
 * نفس المسار اللي بيستخدمه زر الرفع في صفحة «طلباتي».
 */
export async function uploadReceipt(orderId: string, file: File, amount?: number): Promise<string | null> {
  const up = await putReceipt(file);
  if (up.error || !up.path) return up.error ?? 'الرفع مافيش';
  return attachReceipt(orderId, up.path, amount);
}
