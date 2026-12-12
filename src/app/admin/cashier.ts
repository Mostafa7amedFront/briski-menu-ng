import { RouterLink } from '@angular/router';
import { bounceToLogin, hasStoredSession, isAuthDead, stillSignedIn } from '../core/session';
import { Component, inject, signal } from '@angular/core';
import { supabase } from '../core/supabase';
import { egp, n } from '../core/format';

type Row = {
  id: string;
  order_no: string;
  customer_name: string;
  phone: string;
  address: string;
  total: number;
  status: string;
  lat?: number | null;
  lng?: number | null;
  created_at: string;
};

/**
 * شاشة الكاشير: إشعارات الطلبات الجاية + مكان الطلب + تأكيد الاستلام.
 * مفيش أي حاجة تانية على الشاشة.
 */
@Component({
  selector: 'app-admin-cashier',
  template: `
    <div class="adm-page cs-page">
      <header class="cs-head">
        <b>الطلبات الجاية</b>
        <span>{{ cnt(rows().length) }}</span>
        <a class="cs-me-btn" routerLink="/cashier/profile" aria-label="حسابي" title="حسابي">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /></svg>
          <em>حسابي</em>
        </a>
      </header>

      @if (flash()) { <div class="cr-flash">{{ flash() }}</div> }

      @for (o of rows(); track o.id) {
        <article class="cs-card">
          <div class="cs-top">
            <b class="ord-no" dir="ltr">#{{ o.order_no }}</b>
            <span class="cs-when">{{ time(o.created_at) }}</span>
          </div>
          <div class="cs-who">
            <b>{{ o.customer_name }}</b>
            <em dir="ltr">{{ o.phone }}</em>
          </div>
          <p class="cs-addr">{{ o.address }}</p>
          <div class="cs-foot">
            <b class="cs-total">{{ price(o.total) }}</b>
            @if (o.lat && o.lng) {
              <a class="qa-btn map" [href]="'https://www.google.com/maps/search/?api=1&query=' + o.lat + ',' + o.lng" target="_blank" rel="noopener">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z" /><circle cx="12" cy="10" r="2.6" /></svg>
                <span>مكان الطلب</span>
              </a>
            }
          </div>
          @if (o.status === 'new') {
            <button type="button" class="cr-primary" [disabled]="busy() === o.id" (click)="received(o)">
              {{ busy() === o.id ? 'بيتحفظ…' : 'استلمت الطلب' }}
            </button>
          } @else {
            <p class="cs-ok">تم استلام الطلب</p>
          }
        </article>
      }

      @if (!rows().length) {
        <div class="cr-empty-box"><b>مفيش طلبات جاية دلوقتي</b><span>أول ما يوصل طلب هيظهر هنا بمكانه.</span></div>
      }
    </div>
  `,
})
export class AdminCashier {
  readonly rows = signal<Row[]>([]);
  readonly busy = signal<string | null>(null);
  readonly flash = signal('');
  price = egp;
  num = n;

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('orders')
      .select('id,order_no,customer_name,phone,address,total,status,lat,lng,created_at')
      .in('status', ['new', 'confirmed'])
      .order('created_at', { ascending: false })
      .limit(30);
    if (isAuthDead(error)) {
      if (await stillSignedIn(supabase)) {
        await this.load();
        return;
      }
      if (hasStoredSession()) bounceToLogin('/cashier/login');
      return;
    }
    this.rows.set((data ?? []) as Row[]);
  }

  async received(o: Row) {
    if (!supabase || this.busy()) return;
    this.busy.set(o.id);
    const { error } = await supabase.from('orders').update({ status: 'confirmed' }).eq('id', o.id);
    this.busy.set(null);
    if (error) {
      this.flash.set('مقدرناش نسجل الاستلام، جرّب تاني');
    } else {
      this.rows.set(this.rows().map((r) => (r.id === o.id ? { ...r, status: 'confirmed' } : r)));
      this.flash.set('تم تسجيل استلام الطلب ✓');
    }
    setTimeout(() => this.flash.set(''), 2400);
  }

  cnt(v: number): string {
    return `${n(v)} ${v === 1 ? 'طلب' : v === 2 ? 'طلبين' : 'طلبات'}`;
  }

  time(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const ap = d.getHours() < 12 ? 'ص' : 'م';
    return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${ap}`;
  }
}
