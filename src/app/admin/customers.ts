import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminData } from './admin-data';
import { arWhen, egp, n, pl } from '../core/format';
import { waHref } from '../core/phone';

type Row = { phone: string; name: string; count: number; total: number; last: string; canceled: number };

@Component({
  selector: 'app-admin-customers',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>العملاء</h1>
          <p class="adm-sub">{{ cnt(rows().length) }} · مرتّبين بالأحدث</p>
        </div>
        <input class="adm-input" [value]="q()" (input)="q.set(val($event))" placeholder="دوّر بالاسم أو الرقم" style="max-width:240px" />
      </div>

      @if (data.loading() && !data.orders().length) {
        <div class="adm-card"><p class="adm-muted">بيتحمّل…</p></div>
      }

      <div class="cc-list">
        @for (r of rows(); track r.phone) {
          <div class="cc cust" [class.top-cust]="topPhone() === r.phone" [routerLink]="['/admin/customers', r.phone]">
            @if (topPhone() === r.phone) {
              <span class="cc-ribbon" aria-label="أكتر عميل"><b>أكتر عميل</b></span>
            }
            <div class="cc-top">
              <span class="cc-av">{{ initial(r.name) }}</span>
              <span class="cc-id">
                <b>{{ r.name || 'عميل' }}</b>
                <em dir="ltr">{{ r.phone }}</em>
              </span>
            </div>
            @if (r.count > 0) {
              <div class="cc-nums">
                <div><span>الطلبات</span><b>{{ n(r.count) }}</b></div>
                <div><span>المصروف</span><b>{{ price(r.total) }}</b></div>
                <div><span>آخر طلب</span><b class="cc-date">{{ arWhen(r.last) }}</b></div>
              </div>
            } @else {
              <div class="cc-none">لا يوجد طلبات</div>
            }
            <div class="cc-foot">
              <span class="qa-row" (click)="$event.stopPropagation()">
                <a class="qa-btn" [href]="'tel:' + r.phone" aria-label="اتصال"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="17" height="17"><path d="M6.6 3.5h2.2l1.5 3.7-1.9 1.4a12.3 12.3 0 0 0 5.5 5.5l1.4-1.9 3.7 1.5v2.2a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" /></svg><span>اتصال</span></a>
                <a class="qa-btn wa" [href]="wa(r.phone)" target="_blank" rel="noopener" aria-label="واتساب"><svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.16 8.16 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.98-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.48c-.16 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.16 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.22-.17-.47-.29Z" /></svg><span>واتساب</span></a>
              </span>
              <a class="cc-poster" [routerLink]="['/admin/poster', r.phone]" (click)="$event.stopPropagation()">بوستر عميل الشهر</a>
              <span class="cc-more">كل طلباته <span aria-hidden="true">‹</span></span>
            </div>
          </div>
        }
      </div>

      @if (!rows().length && !data.loading()) {
        <div class="cust-empty">
          <b>مفيش عملاء لسه</b>
          <span>أول ما حد يطلب من الموقع هيتسجل هنا بطلباته ومصروفه.</span>
        </div>
      }
    </div>
  `,
})
export class AdminCustomers {
  arWhen = arWhen;
  readonly data = inject(AdminData);
  readonly q = signal('');
  price = egp;
  n = n;
  wa = waHref;

  /** العميل اللي عنده أكبر عدد طلبات — الشريط الدهبي بيروح له لوحده */
  readonly topPhone = computed(() => {
    let best = '';
    let max = 0;
    for (const r of this.rows()) {
      if (r.count > max) { max = r.count; best = r.phone; }
    }
    return max > 0 ? best : '';
  });

  readonly rows = computed<Row[]>(() => {
    const term = this.q().trim();
    const map = new Map<string, Row>();
    for (const o of this.data.orders()) {
      const key = (o.phone || '').replace(/\D/g, '');
      if (!key) continue;
      const cur = map.get(key) ?? { phone: o.phone, name: o.customer_name, count: 0, total: 0, last: o.created_at, canceled: 0 };
      cur.count += 1;
      if (o.status !== 'canceled') cur.total += Number(o.total || 0);
      else cur.canceled += 1;
      if (o.created_at > cur.last) cur.last = o.created_at;
      if (o.customer_name) cur.name = o.customer_name;
      map.set(key, cur);
    }
    let list = [...map.values()].sort((a, b) => b.last.localeCompare(a.last));
    if (term) list = list.filter((r) => r.name.includes(term) || r.phone.includes(term));
    return list;
  });

  constructor() {
    this.data.ensure();
  }

  cnt(v: number): string {
    return `${n(v)} ${pl(v, 'عميل واحد', 'عميلين', 'عملاء', 'عميل')}`;
  }

  initial(name: string): string {
    return (name || 'ع').trim().charAt(0);
  }

  when(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return `${n(d.getDate())}/${n(d.getMonth() + 1)}/${n(d.getFullYear())}`;
  }

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }
}
