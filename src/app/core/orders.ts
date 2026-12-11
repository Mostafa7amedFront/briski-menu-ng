import { supabase } from './supabase';

/** طلب محفوظ على جهاز العميل (localStorage) — عشان صفحة «طلباتي». */
export type SavedOrder = {
  id: string;
  no: string;
  created: string;
  status: string;
  name: string;
  phone: string;
  address: string;
  pay: string;
  method: string;
  subtotal: number;
  delivery: number;
  discount: number;
  total: number;
  coupon?: string | null;
  lines: { name: string; q: number; price: number; contents?: { name: string; q: number }[] }[];
};

export type PlaceInput = {
  name: string;
  phone: string;
  address: string;
  notes: string;
  method: string;
  payLabel: string;
  /** الوجهة اللي العميل حوّل عليها: النوع + الرقم أو العنوان */
  payDest?: string;
  /** رقم عملية التحويل لو العميل دفع بمحفظة */
  paymentRef?: string;
  lines: { name: string; q: number; price: number; contents?: { name: string; q: number }[] }[];
  subtotal: number;
  delivery: number;
  discount: number;
  total: number;
  coupon?: string | null;
  /** بين الموقع اللي العميل حدده (اختياري) */
  lat?: number;
  lng?: number;
};

const KEY = 'briski-orders';

export function savedOrders(): SavedOrder[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(v)) return [];
    return v.sort((a, b) => String(b.created).localeCompare(String(a.created)));
  } catch {
    return [];
  }
}

export function savedOrder(id: string): SavedOrder | undefined {
  return savedOrders().find((o) => o.id === id);
}

function write(list: SavedOrder[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    /* ignore */
  }
}

export function patchSaved(id: string, patch: Partial<SavedOrder>) {
  const list = savedOrders().map((o) => (o.id === id ? { ...o, ...patch } : o));
  write(list);
}

/** تسجيل الطلب في قاعدة البيانات، وترجيع رقم الطلب الحقيقي من السيرفر. */
export async function placeOrder(i: PlaceInput): Promise<{ order?: SavedOrder; error?: string }> {
  if (!supabase) return { error: 'مفيش اتصال بقاعدة البيانات، جرّب تاني.' };
  // ملاحظة مهمة: القراءة المباشرة من جدول الطلبات ممنوعة على العميل (RLS)،
  // فبنضيف الطلب من غير ما نطلب الصف راجع، وبعدها بنجيبه من الدالة المسموحة.
  const { error } = await supabase.from('orders').insert({
    customer_name: i.name,
    phone: i.phone,
    address: i.address,
    notes: i.notes || null,
    items: i.lines,
    subtotal: i.subtotal,
    delivery_fee: i.delivery,
    total: i.total,
    payment_method: i.method,
    payment_label: i.payDest || i.payLabel,
    payment_ref: i.paymentRef || null,
    status: i.method === 'cod' ? 'new' : 'pending_payment',
    lat: i.lat ?? null,
    lng: i.lng ?? null,
    coupon_code: i.coupon || null,
    discount: i.discount || 0,
  });
  if (error) return { error: error.message };

  const rows = await ordersByPhone(i.phone);
  const sorted = rows
    .filter((r) => r && r.created_at)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const row: any = sorted[0];
  if (!row) return { error: 'الطلب اتحفظ بس مش عارفين نجيبه، افتح «طلباتي» بعد شوية.' };
  if (i.coupon) await supabase.rpc('redeem_coupon', { p_code: i.coupon });
  const order: SavedOrder = {
    id: row.id,
    no: row.order_no,
    created: row.created_at,
    status: row.status,
    name: i.name,
    phone: i.phone,
    address: i.address,
    pay: i.payLabel,
    method: i.method,
    subtotal: i.subtotal,
    delivery: i.delivery,
    discount: i.discount,
    total: i.total,
    coupon: i.coupon || null,
    lines: i.lines,
  };
  write([order, ...savedOrders().filter((o) => o.id !== order.id)]);
  return { order };
}

export type CouponCheck =
  | { ok: true; code: string; type: 'percent' | 'fixed'; value: number }
  | { ok: false; error: string };

/** التحقق من كود الخصم في الداتابيز. */
export async function checkCoupon(code: string, subtotal: number): Promise<CouponCheck> {
  if (!supabase) return { ok: false, error: 'مفيش اتصال بقاعدة البيانات' };
  const { data, error } = await supabase.rpc('use_coupon', { p_code: code, p_subtotal: subtotal });
  if (error) return { ok: false, error: error.message };
  return data as CouponCheck;
}

export function discountFor(subtotal: number, c: { type: 'percent' | 'fixed'; value: number }): number {
  const d = c.type === 'percent' ? (subtotal * Number(c.value)) / 100 : Number(c.value);
  return Math.max(0, Math.min(subtotal, Math.round(d)));
}

/** حالة الطلب الحقيقية من السيرفر. */
export async function liveOrder(id: string): Promise<any | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('order_by_id', { p_id: id });
  if (error) return null;
  const row = Array.isArray(data) ? data[0] : data;
  return row ?? null;
}

/** كل طلبات رقم موبايل معيّن. */
/** أسباب رفض الإيصال للعميل (بترجّع id الطلب والسبب). */
export async function rejectReasons(phone: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (!supabase) return out;
  const { data, error } = await supabase.rpc('reject_reasons', { p_phone: phone });
  if (error || !Array.isArray(data)) return out;
  for (const r of data as { order_id: string; reason: string }[]) {
    if (r?.order_id && r?.reason) out[r.order_id] = r.reason;
  }
  return out;
}

export async function ordersByPhone(phone: string): Promise<any[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('orders_by_phone', { p_phone: phone });
  if (error) return [];
  return Array.isArray(data) ? data : [];
}

export const STATUS_LABEL: Record<string, string> = {
  pending_payment: 'بانتظار تأكيد الدفع',
  new: 'جديد',
  confirmed: 'تم التأكيد',
  preparing: 'بيتحضّر',
  on_the_way: 'في الطريق',
  done: 'تم التسليم',
  canceled: 'ملغي',
};
