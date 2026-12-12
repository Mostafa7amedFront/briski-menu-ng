import { Injectable, computed, signal } from '@angular/core';
import { supabase } from '../core/supabase';
import { bounceToLogin, hasStoredSession, isAuthDead, stillSignedIn } from '../core/session';

/**
 * طبقة البيانات الوحيدة للوحة التحكم.
 *
 * كل الشاشات بتتكلم مع السيرفس ده بس. جواه مسارين:
 *  1) Supabase (الأساسي): نفس الجداول اللي في supabase/migrations/0001_init.sql.
 *  2) وضع تجريبي محلي: بيشتغل بس لو مفاتيح Supabase لسه فاضية، عشان الشاشات
 *     تبان وتتضغط قبل ما المشروع يتعمل. بيتخزن في localStorage ومش بيأثر
 *     على الموقع المنشور.
 *
 * لما المفاتيح تتحط، المسار التجريبي بيتقفل لوحده من غير تغيير في الكومبوننتس.
 */

export type AdminCategory = {
  id: string;
  name: string;
  note?: string | null;
  cover_url?: string | null;
  sort_order?: number;
  is_active?: boolean;
};

export type AdminProduct = {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  image_url?: string | null;
  category_id: string | null;
  is_available: boolean;
  sort_order?: number;
  discount_percent?: number | null;
  old_price?: number | null;
  created_at?: string;
};

export type AdminOffer = {
  id: string;
  title: string;
  description?: string | null;
  image_url?: string | null;
  price: number;
  items: { name: string; q: number }[];
  is_active: boolean;
  sort_order?: number;
};

export type AdminOrder = {
  id: string;
  order_no: string;
  customer_name: string;
  phone: string;
  address: string;
  notes?: string | null;
  items: { name: string; q: number; price: number; contents?: { name: string; q: number }[] }[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  payment_method: 'cod' | 'vodafone' | 'instapay';
  payment_label?: string | null;
  payment_ref?: string | null;
  status: 'pending_payment' | 'new' | 'confirmed' | 'preparing' | 'on_the_way' | 'done' | 'canceled';
  receipt_url?: string | null;
  receipt_amount?: number | null;
  reject_reason?: string | null;
  lat?: number | null;
  lng?: number | null;
  courier_id?: string | null;
  confirmed_by?: string | null;
  assigned_at?: string | null;
  coupon_code?: string | null;
  discount?: number | null;
  created_at: string;
};

const DEMO_KEY = 'briski-admin-demo-v1';

function demoSeed() {
  return {
    cats: [] as AdminCategory[],
    items: [] as AdminProduct[],
  };
}

@Injectable({ providedIn: 'root' })
export class AdminData {
  readonly live = !!supabase;

  readonly cats = signal<AdminCategory[]>([]);
  readonly offers = signal<AdminOffer[]>([]);
  readonly items = signal<AdminProduct[]>([]);
  readonly orders = signal<AdminOrder[]>([]);
  readonly loading = signal(false);

  // ===== ترقيم الصفحات من السيرفر: الطلبات بتتجاب صفحة صفحة مع العدد الكلي =====
  readonly ordersPage = signal<AdminOrder[]>([]);
  readonly ordersTotal = signal(0);
  readonly ordersCounts = signal<Record<string, number>>({});
  readonly ordersTiles = signal<{ all: number; paid: number; wait: number }>({ all: 0, paid: 0, wait: 0 });
  private ordersSeq = 0;

  private ordersHead(q: string) {
    const sb: any = supabase;
    let b: any = sb.from('orders').select('id', { count: 'exact', head: true });
    const term = (q || '').trim();
    if (term) {
      const digits = term.replace(/\D/g, '');
      const ors = [`customer_name.ilike.%${term}%`, `phone.ilike.%${term}%`];
      if (digits) ors.push(`order_no.eq.${digits}`);
      b = b.or(ors.join(','));
    }
    return b;
  }

  async loadOrders(opts: { page: number; size: number; statuses?: string[]; q?: string }) {
    const seq = ++this.ordersSeq;
    const size = Math.max(1, opts.size || 20);
    const page = Math.max(1, opts.page || 1);
    const from = (page - 1) * size;
    const term = (opts.q || '').trim();
    const sb: any = supabase;
    let b: any = sb.from('orders').select('*', { count: 'exact' });
    if (opts.statuses && opts.statuses.length === 1) b = b.eq('status', opts.statuses[0]);
    else if (opts.statuses && opts.statuses.length > 1) b = b.in('status', opts.statuses);
    if (term) {
      const digits = term.replace(/\D/g, '');
      const ors = [`customer_name.ilike.%${term}%`, `phone.ilike.%${term}%`];
      if (digits) ors.push(`order_no.eq.${digits}`);
      b = b.or(ors.join(','));
    }
    const { data, count, error } = await b.order('created_at', { ascending: false }).range(from, from + size - 1);
    if (seq !== this.ordersSeq) return;
    if (error) {
      this.ordersPage.set([]);
      this.ordersTotal.set(0);
      this.error.set(error.message);
      return;
    }
    this.ordersPage.set((data || []) as AdminOrder[]);
    this.ordersTotal.set(count || 0);
  }

  // ===== ترقيم المنتجات من السيرفر =====
  readonly productsPage = signal<AdminProduct[]>([]);
  readonly productsTotal = signal(0);
  readonly productsCounts = signal<Record<string, number>>({});
  private productsSeq = 0;

  private productsQuery(q: string, cat: string) {
    const sb: any = supabase;
    let b: any = sb.from('products').select('id', { count: 'exact', head: true });
    if (cat) b = b.eq('category_id', cat);
    const term = (q || '').trim();
    if (term) b = b.or(`name.ilike.%${term}%,description.ilike.%${term}%`);
    return b;
  }

  async loadProducts(opts: { page: number; size: number; cat?: string; q?: string }) {
    const seq = ++this.productsSeq;
    const size = Math.max(1, opts.size || 20);
    const page = Math.max(1, opts.page || 1);
    const from = (page - 1) * size;
    const sb: any = supabase;
    let b: any = sb.from('products').select('*', { count: 'exact' });
    if (opts.cat) b = b.eq('category_id', opts.cat);
    const term = (opts.q || '').trim();
    if (term) b = b.or(`name.ilike.%${term}%,description.ilike.%${term}%`);
    const { data, count, error } = await b.order('created_at', { ascending: false }).order('sort_order').range(from, from + size - 1);
    if (seq !== this.productsSeq) return;
    if (error) {
      this.productsPage.set([]);
      this.productsTotal.set(0);
      this.error.set(error.message);
      return;
    }
    this.productsPage.set((data || []) as AdminProduct[]);
    this.productsTotal.set(count || 0);
  }

  async loadProductCounts(q: string) {
    const cats = this.cats();
    const [all, ...per] = await Promise.all([
      this.productsQuery(q, '').then((r: any) => r.count || 0),
      ...cats.map((c) => this.productsQuery(q, c.id).then((r: any) => r.count || 0)),
    ]);
    const map: Record<string, number> = { '': all };
    cats.forEach((c, i) => (map[c.id] = per[i] || 0));
    this.productsCounts.set(map);
  }

  async loadOrderCounts(q: string) {
    const mk = (statuses?: string[]) => {
      let b: any = this.ordersHead(q);
      if (statuses && statuses.length === 1) b = b.eq('status', statuses[0]);
      else if (statuses && statuses.length > 1) b = b.in('status', statuses);
      return b.then((r: any) => r.count || 0);
    };
    const [all, neu, prep, way, done, cancel] = await Promise.all([
      mk(),
      mk(['new']),
      mk(['preparing', 'confirmed']),
      mk(['on_the_way']),
      mk(['done']),
      mk(['canceled']),
    ]);
    this.ordersCounts.set({ all, new: neu, preparing: prep, on_the_way: way, done, canceled: cancel });
    const [tAll, tPaid, tWait] = await Promise.all([
      this.ordersHead('').then((r: any) => r.count || 0),
      this.ordersHead('').or('status.eq.done,receipt_url.not.is.null').then((r: any) => r.count || 0),
      this.ordersHead('').eq('status', 'new').then((r: any) => r.count || 0),
    ]);
    this.ordersTiles.set({ all: tAll, paid: tPaid, wait: tWait });
  }
  readonly error = signal('');

  private started = false;

  readonly countByCat = computed(() => {
    const m = new Map<string, number>();
    for (const i of this.items()) m.set(String(i.category_id), (m.get(String(i.category_id)) ?? 0) + 1);
    return m;
  });

  readonly avgPrice = computed(() => {
    const it = this.items();
    if (!it.length) return 0;
    return Math.round(it.reduce((s, i) => s + Number(i.price), 0) / it.length);
  });

  catLabel(id: string | null): string {
    if (!id) return '—';
    return this.cats().find((c) => c.id === id)?.name ?? '—';
  }

  product(id: string): AdminProduct | undefined {
    return this.items().find((i) => i.id === id);
  }

  /** بتتنادى من كل شاشة مرة واحدة عند الفتح. */
  async ensure() {
    if (this.started) return;
    this.started = true;
    await this.reload();
  }

  async reload() {
    this.loading.set(true);
    this.error.set('');
    try {
      if (!supabase) {
        this.loadDemo();
      } else {
        const [c, p, o, of] = await Promise.all([
          supabase.from('categories').select('*').order('sort_order'),
          supabase.from('products').select('*').order('sort_order').order('created_at', { ascending: false }),
          supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(100),
          supabase.from('offers').select('*').order('sort_order'),
        ]);
        if ([c, p, o, of].some((r) => isAuthDead(r.error))) {
          // بنجرّب نجدّد الجلسة قبل ما نطرد: ريفريش فاشل مؤقت مش تسجيل خروج
          const alive = await stillSignedIn(supabase);
          if (alive) {
            const [c2, p2, o2, of2] = await Promise.all([
              supabase.from('categories').select('*').order('sort_order'),
              supabase.from('products').select('*').order('sort_order'),
              supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(100),
              supabase.from('offers').select('*').order('sort_order'),
            ]);
            this.cats.set((c2.data ?? []) as AdminCategory[]);
            this.items.set((p2.data ?? []) as AdminProduct[]);
            this.orders.set((o2.data ?? []) as AdminOrder[]);
            this.offers.set((of2.data ?? []) as AdminOffer[]);
            if (![c2, p2, o2, of2].some((r) => isAuthDead(r.error))) return;
          }
          if (!hasStoredSession()) return; // الجارد بيتعامل معاها
          this.error.set('الجلسة خلصت. سجّل دخول تاني.');
          bounceToLogin('/admin/login');
          return;
        }
        if (c.error || p.error) throw new Error('load');
        if (o.error) this.error.set('مشكلة في تحميل الطلبات. جرّب تحديث الصفحة.');
        this.cats.set((c.data ?? []) as AdminCategory[]);
        this.offers.set((of.error ? [] : of.data ?? []) as AdminOffer[]);
        this.items.set((p.data ?? []) as AdminProduct[]);
        this.orders.set((o.error ? [] : o.data ?? []) as AdminOrder[]);
      }
    } catch (e: any) {
      if (e && (e as Error).message && (e as Error).message !== 'load') console.warn('[briski]', e);
      this.error.set('مشكلة في تحميل البيانات. جرّب تحديث الصفحة.');
    } finally {
      this.loading.set(false);
    }
  }

  /** تحديث هادي من غير ما الشاشة ترمش — بيستخدمه اللايف والسحب الدوري. */
  async refreshQuiet() {
    if (!supabase) return;
    try {
      const [c, p, o, of] = await Promise.all([
        supabase.from('categories').select('*').order('sort_order'),
        supabase.from('products').select('*').order('sort_order').order('created_at', { ascending: false }),
        supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(100),
        supabase.from('offers').select('*').order('sort_order'),
      ]);
      if (!c.error && c.data) this.cats.set(c.data as AdminCategory[]);
      if (!p.error && p.data) this.items.set(p.data as AdminProduct[]);
      if (!o.error && o.data) this.orders.set(o.data as AdminOrder[]);
      if (!of.error && of.data) this.offers.set(of.data as AdminOffer[]);
    } catch {
      /* اللايف أو السحب بيعيد المحاولة لوحده */
    }
  }

  // ------------------------------------------------------------------ عروض
  async addOffer(o: { title: string; price: number; description?: string; image_url?: string; items: { name: string; q: number }[] }): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const { error } = await supabase.from('offers').insert({
      title: o.title.trim(),
      price: o.price,
      description: o.description?.trim() || null,
      image_url: o.image_url?.trim() || null,
      items: o.items,
      is_active: true,
      sort_order: this.offers().length,
    });
    if (error) return this.human(error);
    await this.reload();
    return null;
  }

  async updateOffer(id: string, patch: Partial<AdminOffer>): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const { error } = await supabase.from('offers').update(patch).eq('id', id);
    if (error) return this.human(error);
    await this.reload();
    return null;
  }

  async deleteOffer(id: string): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const { error } = await supabase.from('offers').delete().eq('id', id);
    if (error) return this.human(error);
    await this.reload();
    return null;
  }

  // ------------------------------------------------------------------ منتجات
  async addProduct(p: Omit<AdminProduct, 'id'>): Promise<string | null> {
    if (!supabase) {
      const demo = this.demoRead();
      demo.items = [{ ...p, id: 'p' + Date.now().toString(36) }, ...demo.items];
      this.demoWrite(demo);
      return null;
    }
    const { error } = await supabase.from('products').insert(p);
    if (error) return this.human(error);
    await this.reload();
    return null;
  }

  async updateProduct(id: string, patch: Partial<AdminProduct>): Promise<string | null> {
    if (!supabase) {
      const demo = this.demoRead();
      demo.items = demo.items.map((i) => (i.id === id ? { ...i, ...patch } : i));
      this.demoWrite(demo);
      return null;
    }
    const { error } = await supabase.from('products').update(patch).eq('id', id);
    if (error) return this.human(error);
    await this.reload();
    return null;
  }

  async deleteProduct(id: string): Promise<string | null> {
    if (!supabase) {
      const demo = this.demoRead();
      demo.items = demo.items.filter((i) => i.id !== id);
      this.demoWrite(demo);
      return null;
    }
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) return this.human(error);
    await this.reload();
    return null;
  }

  // ------------------------------------------------------------------ أقسام
  async addCat(name: string, cover_url?: string): Promise<string | null> {
    if (!supabase) {
      const demo = this.demoRead();
      demo.cats = [...demo.cats, { id: 'c' + Date.now().toString(36), name, cover_url: cover_url ?? null, sort_order: demo.cats.length, is_active: true }];
      this.demoWrite(demo);
      return null;
    }
    const { error } = await supabase.from('categories').insert({ name, cover_url: cover_url ?? null });
    if (error) return this.human(error);
    await this.reload();
    return null;
  }

  async updateCat(id: string, patch: Partial<AdminCategory>): Promise<string | null> {
    if (!supabase) {
      const demo = this.demoRead();
      demo.cats = demo.cats.map((c) => (c.id === id ? { ...c, ...patch } : c));
      this.demoWrite(demo);
      return null;
    }
    const { error } = await supabase.from('categories').update(patch).eq('id', id);
    if (error) return this.human(error);
    await this.reload();
    return null;
  }

  async deleteCat(id: string): Promise<string | null> {
    const n = this.countByCat().get(id) ?? 0;
    if (n > 0) return `فيه ${n} منتج في القسم ده، انقلهم أو امسحهم الأول.`;
    if (!supabase) {
      const demo = this.demoRead();
      demo.cats = demo.cats.filter((c) => c.id !== id);
      this.demoWrite(demo);
      return null;
    }
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) return this.human(error);
    await this.reload();
    return null;
  }

  // ------------------------------------------------------------------ صور
  /** بترفع صورة المنتج على باكت product-images وبترجع اللينك العام. */
  async uploadProductImage(file: File): Promise<{ url?: string; error?: string }> {
    if (!supabase) return { url: await toDataUrl(file) };
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const up = await supabase.storage.from('product-images').upload(path, file, { upsert: false });
    if (up.error) return { error: up.error.message };
    const pub = supabase.storage.from('product-images').getPublicUrl(path);
    return { url: pub.data.publicUrl };
  }

  // ------------------------------------------------------------------ طلبات
  /** إسناد الطلب لدليفري + وقت الإسناد. */
  async assignCourier(id: string, courierId: string): Promise<string | null> {
    if (!supabase) return 'الطلبات بتحتاج السيرفر';
    const { error } = await supabase
      .from('orders')
      .update({ courier_id: courierId, assigned_at: new Date().toISOString() })
      .eq('id', id);
    if (error) return this.human(error);
    await this.reload();
    return null;
  }

  /** رسالة عربية للمستخدم، والتفاصيل التقنية في الكونسول بس */
  private human(e: { message?: string } | null): string {
    if (e?.message) console.warn('[briski]', e.message);
    return 'حصلت مشكلة، جرّب تاني.';
  }

  async setOrderStatus(id: string, status: AdminOrder['status'], reason?: string): Promise<string | null> {
    if (!supabase) return 'الطلبات بتحتاج السيرفر';
    const patch: Record<string, unknown> = { status };
    patch['reject_reason'] = status === 'canceled' ? (reason || null) : null;
    const { error } = await supabase.from('orders').update(patch).eq('id', id);
    if (error) return this.human(error);
    await this.reload();
    return null;
  }

  /** لينك مؤقت لصورة الإيصال (الباكت خاص). */
  async receiptUrl(path: string): Promise<string | null> {
    if (!supabase) return path;
    const { data } = await supabase.storage.from('receipts').createSignedUrl(path, 600);
    return data?.signedUrl ?? null;
  }

  // ------------------------------------------------------- الوضع التجريبي
  private loadDemo() {
    const demo = this.demoRead();
    this.cats.set(demo.cats);
    this.items.set(demo.items);
    this.orders.set([]);
  }

  private demoRead(): { cats: AdminCategory[]; items: AdminProduct[] } {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (raw) {
        const v = JSON.parse(raw);
        if (Array.isArray(v?.cats) && Array.isArray(v?.items)) return v;
      }
    } catch {
      /* ignore */
    }
    return demoSeed();
  }

  private demoWrite(s: { cats: AdminCategory[]; items: AdminProduct[] }) {
    try {
      localStorage.setItem(DEMO_KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
    this.loadDemo();
  }
}

function toDataUrl(f: File): Promise<string> {
  return new Promise((res) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.readAsDataURL(f);
  });
}
