import { Injectable, computed, signal } from '@angular/core';
import { supabase } from '../core/supabase';

export type Branch = {
  id: string;
  label: string;
  address: string;
  phone?: string | null;
  lat?: number | null;
  lng?: number | null;
  is_primary: boolean;
  sort_order: number;
};
export type PhoneRow = { id: string; phone: string; label?: string | null; has_call: boolean; has_whatsapp: boolean; sort_order: number };
export type SocialRow = { id: string; platform: string; url: string; sort_order: number };
/** طريقة دفع يضيفها صاحب المطعم بنفسه: النوع + الرقم/العنوان. */
export type PayMethod = {
  id: string;
  kind: 'vodafone' | 'instapay';
  value: string;
  holder: string | null;
  title: string | null;
  active: boolean;
  sort_order: number;
};
export type Settings = {
  id: boolean;
  name: string;
  delivery_fee: number;
  vodafone_cash: string | null;
  instapay_name: string | null;
  instapay_handle: string | null;
  hours: string | null;
};
export type Coupon = {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  min_total: number;
  max_uses: number | null;
  uses: number;
  expires_at: string | null;
  active: boolean;
};

/** إعدادات المطعم والفروع والأرقام والسوشيال والكوبونات — كلها في الداتابيز. */
@Injectable({ providedIn: 'root' })
export class AdminConfig {
  readonly settings = signal<Settings | null>(null);
  readonly branches = signal<Branch[]>([]);
  readonly phones = signal<PhoneRow[]>([]);
  readonly socials = signal<SocialRow[]>([]);
  readonly payMethods = signal<PayMethod[]>([]);
  readonly coupons = signal<Coupon[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  readonly ready = computed(() => !!this.settings());

  async load() {
    if (!supabase) {
      this.error.set('محتاج اتصال بقاعدة البيانات');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const [s, a, p, so, c, pm] = await Promise.all([
      supabase.from('restaurant_settings').select('*').limit(1),
      supabase.from('restaurant_addresses').select('*').order('sort_order'),
      supabase.from('restaurant_phones').select('*').order('sort_order'),
      supabase.from('social_links').select('*').order('sort_order'),
      supabase.from('coupons').select('*').order('created_at', { ascending: false }),
      supabase.from('payment_methods').select('*').order('sort_order'),
    ]);
    this.loading.set(false);
    const err = s.error || a.error || p.error || so.error || c.error || pm.error;
    if (err) {
      this.error.set(err.message);
      return;
    }
    this.settings.set(((s.data ?? [])[0] as Settings) ?? null);
    this.branches.set((a.data ?? []) as Branch[]);
    this.phones.set((p.data ?? []) as PhoneRow[]);
    this.socials.set((so.data ?? []) as SocialRow[]);
    this.coupons.set((c.data ?? []) as Coupon[]);
    this.payMethods.set((pm.data ?? []) as PayMethod[]);
  }

  // -------------------------------------------------------------- إعدادات
  async saveSettings(patch: Partial<Settings>): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال بقاعدة البيانات';
    const { error } = await supabase.from('restaurant_settings').update(patch).eq('id', true);
    if (error) return error.message;
    await this.load();
    return null;
  }

  // --------------------------------------------------------------- الفروع
  async addBranch(b: Omit<Branch, 'id' | 'sort_order'>): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const { error } = await supabase
      .from('restaurant_addresses')
      .insert({
        label: b.label,
        address: b.address,
        phone: b.phone || null,
        lat: b.lat ?? null,
        lng: b.lng ?? null,
        is_primary: false,
        sort_order: this.branches().length,
      });
    if (error) return error.message;
    await this.load();
    return null;
  }

  async updateBranch(id: string, patch: Partial<Branch>): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    if (patch.is_primary) {
      // لازم فرع أساسي واحد بس
      await supabase.from('restaurant_addresses').update({ is_primary: false }).neq('id', id);
    }
    const { error } = await supabase.from('restaurant_addresses').update(patch).eq('id', id);
    if (error) return error.message;
    await this.load();
    return null;
  }

  async deleteBranch(id: string): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const { error } = await supabase.from('restaurant_addresses').delete().eq('id', id);
    if (error) return error.message;
    await this.load();
    return null;
  }

  // --------------------------------------------------------------- الأرقام
  async addPhone(phone: string, label: string): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const { error } = await supabase
      .from('restaurant_phones')
      .insert({ phone, label: label || null, sort_order: this.phones().length });
    if (error) return error.message;
    await this.load();
    return null;
  }

  async updatePhone(
    id: string,
    patch: { label?: string | null; has_call?: boolean; has_whatsapp?: boolean }
  ): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const { error } = await supabase.from('restaurant_phones').update(patch).eq('id', id);
    if (error) return error.message;
    await this.load();
    return null;
  }

  async deletePhone(id: string): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const { error } = await supabase.from('restaurant_phones').delete().eq('id', id);
    if (error) return error.message;
    await this.load();
    return null;
  }

  // -------------------------------------------------------------- السوشيال
  async saveSocial(platform: string, url: string): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const found = this.socials().find((s) => s.platform === platform);
    if (url.trim() === '') {
      if (found) await supabase.from('social_links').delete().eq('id', found.id);
    } else if (found) {
      const { error } = await supabase.from('social_links').update({ url }).eq('id', found.id);
      if (error) return error.message;
    } else {
      const { error } = await supabase.from('social_links').insert({ platform, url, sort_order: this.socials().length });
      if (error) return error.message;
    }
    await this.load();
    return null;
  }

  // -------------------------------------------------------------- الكوبونات
  async saveCoupon(c: Partial<Coupon> & { id?: string }): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const row: any = {
      code: (c.code ?? '').trim().toUpperCase(),
      type: c.type ?? 'percent',
      value: Number(c.value ?? 0),
      min_total: Number(c.min_total ?? 0),
      max_uses: c.max_uses == null || (c.max_uses as any) === '' ? null : Number(c.max_uses),
      expires_at: c.expires_at || null,
      active: c.active ?? true,
    };
    if (!row.code) return 'اكتب كود الكوبون';
    if (c.id) {
      const { error } = await supabase.from('coupons').update(row).eq('id', c.id);
      if (error) return error.message;
    } else {
      const { error } = await supabase.from('coupons').insert(row);
      if (error) return error.message.includes('duplicate') ? 'الكود ده موجود بالفعل' : error.message;
    }
    await this.load();
    return null;
  }

  async deleteCoupon(id: string): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const { error } = await supabase.from('coupons').delete().eq('id', id);
    if (error) return error.message;
    await this.load();
    return null;
  }

  // ------------------------------------------------------------ طرق الدفع
  async addPayMethod(m: { kind: 'vodafone' | 'instapay'; value: string; holder?: string; title?: string }): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const { error } = await supabase.from('payment_methods').insert({
      kind: m.kind,
      value: m.value.trim(),
      holder: m.holder?.trim() || null,
      title: m.title?.trim() || null,
      active: true,
      sort_order: this.payMethods().length,
    });
    if (error) return error.message;
    await this.load();
    return null;
  }

  async updatePayMethod(id: string, patch: Partial<PayMethod>): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const { error } = await supabase.from('payment_methods').update(patch).eq('id', id);
    if (error) return error.message;
    await this.load();
    return null;
  }

  async deletePayMethod(id: string): Promise<string | null> {
    if (!supabase) return 'محتاج اتصال';
    const { error } = await supabase.from('payment_methods').delete().eq('id', id);
    if (error) return error.message;
    await this.load();
    return null;
  }
}
