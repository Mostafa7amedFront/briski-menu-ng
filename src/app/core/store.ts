import { Injectable, computed, signal } from '@angular/core';
import { supabase } from './supabase';

export type Product = {
  id: string;
  name: string;
  price: number;
  desc?: string;
  image?: string;
  cat?: string;
  /** السعر قبل الخصم لو فيه خصم على المنتج */
  oldPrice?: number;
  discountPct?: number;
};

export type Category = { id: string; label: string; note?: string; cover?: string; items: Product[] };
export type Branch = { id: string; label: string; address: string; phone?: string; isPrimary: boolean; sortOrder: number };
export type PhoneRow = { id: string; phone: string; label?: string; call: boolean; whatsapp: boolean; sortOrder: number };
export type Social = { id: string; platform: string; url: string; sortOrder: number };
export type Offer = {
  id: string;
  title: string;
  desc?: string;
  image?: string;
  price: number;
  /** مكونات العرض: اسم الصنف والكمية */
  items: { name: string; q: number }[];
  active: boolean;
  sortOrder: number;
};

export type PayMethod = { id: string; kind: 'vodafone' | 'instapay'; value: string; holder?: string; title?: string; active: boolean; sortOrder: number };

export type Settings = {
  name: string;
  deliveryFee: number;
  vodafoneCash: string;
  instapayName: string;
  instapayHandle: string;
  hours: string;
};

/** قيم احتياطية عشان مفيش حاجة تطلع فاضية لو الداتابيز لسه بتوصل. */
export const FALLBACK_SETTINGS: Settings = {
  name: 'بريسكي',
  deliveryFee: 20,
  vodafoneCash: '',
  instapayName: 'بريسكي',
  instapayHandle: '',
  hours: '',
};

export const FALLBACK_BRANCH: Branch = {
  id: 'local',
  label: 'الفرع',
  address: 'المنوفية - تلا',
  isPrimary: true,
  sortOrder: 0,
};

type State = 'idle' | 'loading' | 'ready' | 'error';

/**
 * مصدر البيانات الوحيد للموقع: كل حاجة بتتقرأ من سوبابيز.
 * كل قسم ليه حالة تحميل و خطأ، والصفحات بتعرض سكيلتون أو زرار إعادة محاولة
 * على حسب الحالة. مفيش أي داتا ثابتة في الكود غير القيم الاحتياطية فوق.
 */
@Injectable({ providedIn: 'root' })
export class Store {
  readonly menuState = signal<State>('idle');
  readonly settingsState = signal<State>('idle');
  readonly menuError = signal<string | null>(null);
  readonly settingsError = signal<string | null>(null);

  readonly cats = signal<Category[]>([]);
  readonly settings = signal<Settings>(FALLBACK_SETTINGS);
  readonly branches = signal<Branch[]>([]);
  readonly phones = signal<PhoneRow[]>([]);
  readonly socials = signal<Social[]>([]);
  readonly payments = signal<PayMethod[]>([]);
  readonly offers = signal<Offer[]>([]);
  /** العروض اللي بتظهر للعميل: شغالة ومعاها سعر */
  readonly activeOffers = computed(() => this.offers().filter((o) => o.active && o.price > 0));
  /** الطرق اللي فعلًا بتظهر للعميل: شغالة ومعاها رقم أو عنوان مكتوب. */
  readonly activePayments = computed(() => {
    const seen = new Set<string>();
    return this.payments().filter((p) => {
      const v = (p.value ?? '').trim();
      if (!p.active || !v) return false;
      const key = p.kind + '|' + v;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });

  readonly products = computed(() => this.cats().flatMap((c) => c.items));
  readonly byId = computed(() => {
    const m = new Map<string, Product>();
    for (const p of this.products()) m.set(p.id, p);
    return m;
  });
  readonly loading = computed(() => this.menuState() === 'loading' && !this.cats().length);
  readonly failed = computed(() => this.menuState() === 'error' && !this.cats().length);
  readonly deliveryFee = computed(() => this.settings().deliveryFee);
  readonly mainBranch = computed<Branch>(() => {
    const list = this.branches();
    return list.find((b) => b.isPrimary) ?? list[0] ?? FALLBACK_BRANCH;
  });

  private menuLoaded = false;

  product(id: string): Product | undefined {
    return this.byId().get(id);
  }

  item(id: string): Product | undefined {
    return this.product(id);
  }

  /** تحميل المنيو (أقسام + منتجات). بيرجع من غير ما يعمل حاجة لو محمّل خلاص. */
  async loadMenu(force = false) {
    if (this.menuLoaded && !force) return;
    if (!supabase) {
      this.menuState.set('error');
      this.menuError.set('مفيش اتصال بقاعدة البيانات');
      return;
    }
    this.menuState.set('loading');
    await new Promise((r) => setTimeout(r, 700));
    this.menuError.set(null);
    try {
      const [c, p] = await Promise.all([
        supabase.from('categories').select('*').eq('is_active', true).order('sort_order'),
        supabase.from('products').select('*').eq('is_available', true).order('sort_order'),
      ]);
      if (c.error) throw new Error(c.error.message);
      if (p.error) throw new Error(p.error.message);

      const products = (p.data ?? []).map((row: any) => this.toProduct(row));
      const cats: Category[] = (c.data ?? []).map((row: any) => ({
        id: row.slug || row.id,
        label: row.name,
        note: row.note ?? undefined,
        cover: row.cover_url ?? undefined,
        items: products.filter((x) => x.cat === row.id),
      }));
      // الأقسام الفاضية مش بتظهر للعميل خالص
      this.cats.set(cats.filter((c) => c.items.length > 0));
      this.menuLoaded = true;
      this.menuState.set('ready');
    } catch (e: any) {
      this.menuState.set('error');
      this.menuError.set(e?.message ?? 'تعذر تحميل المنيو');
    }
  }

  /** تحميل الإعدادات والفروع والأرقام والسوشيال. */
  async loadSettings(force = false) {
    if (!supabase) {
      this.settingsState.set('error');
      return;
    }
    this.settingsState.set('loading');
    await new Promise((r) => setTimeout(r, 700));
    this.settingsError.set(null);
    try {
      const [s, a, ph, so, pm, of] = await Promise.all([
        supabase.from('restaurant_settings').select('*').limit(1),
        supabase.from('restaurant_addresses').select('*').order('sort_order'),
        supabase.from('restaurant_phones').select('*').order('sort_order'),
        supabase.from('social_links').select('*').order('sort_order'),
        supabase.from('payment_methods').select('*').order('sort_order'),
        supabase.from('offers').select('*').order('sort_order'),
      ]);
      const row: any = (s.data ?? [])[0];
      if (row) {
        this.settings.set({
          name: row.name ?? FALLBACK_SETTINGS.name,
          deliveryFee: Number(row.delivery_fee ?? FALLBACK_SETTINGS.deliveryFee),
          vodafoneCash: row.vodafone_cash ?? '',
          instapayName: row.instapay_name ?? FALLBACK_SETTINGS.instapayName,
          instapayHandle: row.instapay_handle ?? '',
          hours: row.hours ?? '',
        });
      }
      this.branches.set(
        (a.data ?? []).map((r: any) => ({
          id: r.id,
          label: r.label || 'الفرع',
          address: r.address ?? '',
          phone: r.phone ?? undefined,
          isPrimary: !!r.is_primary,
          sortOrder: Number(r.sort_order ?? 0),
        })),
      );
      this.phones.set(
        (ph.data ?? []).map((r: any) => ({
          id: r.id,
          phone: r.phone,
          label: r.label ?? undefined,
          call: r.has_call !== false,
          whatsapp: !!r.has_whatsapp,
          sortOrder: Number(r.sort_order ?? 0),
        })),
      );
      this.socials.set(
        (so.data ?? []).map((r: any) => ({
          id: r.id,
          platform: r.platform,
          url: r.url,
          sortOrder: Number(r.sort_order ?? 0),
        })),
      );
      this.payments.set(
        (pm.data ?? []).map((r: any) => ({
          id: r.id,
          kind: r.kind === 'instapay' ? 'instapay' : 'vodafone',
          value: r.value ?? '',
          holder: r.holder ?? undefined,
          title: r.title ?? undefined,
          active: r.active !== false,
          sortOrder: Number(r.sort_order ?? 0),
        })),
      );
      this.offers.set(
        (of.error ? [] : of.data ?? []).map((r: any) => ({
          id: r.id,
          title: r.title ?? '',
          desc: r.description ?? undefined,
          image: r.image_url ?? undefined,
          price: Number(r.price ?? 0),
          items: Array.isArray(r.items) ? r.items : [],
          active: r.is_active !== false,
          sortOrder: Number(r.sort_order ?? 0),
        })),
      );
      this.settingsState.set('ready');
    } catch (e: any) {
      this.settingsState.set('error');
      this.settingsError.set(e?.message ?? 'تعذر تحميل الإعدادات');
    }
  }

  async loadAll(force = false) {
    await Promise.all([this.loadMenu(force), this.loadSettings(force)]);
  }

  private toProduct(row: any): Product {
    const price = Number(row.price ?? 0);
    const pct = Number(row.discount_percent ?? 0);
    const oldPrice = row.old_price != null ? Number(row.old_price) : pct > 0 ? price : undefined;
    const finalPrice = pct > 0 ? Math.round(price * (1 - pct / 100)) : price;
    return {
      id: row.id,
      name: row.name,
      price: finalPrice,
      desc: row.description ?? undefined,
      image: row.image_url ?? undefined,
      cat: row.category_id ?? undefined,
      oldPrice: oldPrice && oldPrice > finalPrice ? oldPrice : undefined,
      discountPct: pct > 0 ? pct : undefined,
    };
  }
}
