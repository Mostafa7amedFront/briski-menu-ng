import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminData, AdminOrder } from './admin-data';
import { egp, n, pl } from '../core/format';
import { waHref } from '../core/phone';

/** صفحة العميل: كل طلباته وإجمالياته. */
@Component({
  selector: 'app-admin-customer',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>{{ name() || 'عميل' }}</h1>
          <p class="adm-sub" dir="ltr">{{ phone() }}</p>
        </div>
        <a class="ds-btn sm" routerLink="/admin/customers">رجوع</a>
      </div>

      @if (!orders().length) {
        <div class="cust-empty">
          <b>مفيش طلبات للعميل ده</b>
          <span>مفيش أي طلب مسجل على الرقم {{ phone() }}.</span>
        </div>
      } @else {
        <div class="cust-acts">
          <a class="qa-btn" [href]="'tel:' + phone()" aria-label="اتصال"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M6.6 3.5h2.2l1.5 3.7-1.9 1.4a12.3 12.3 0 0 0 5.5 5.5l1.4-1.9 3.7 1.5v2.2a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" /></svg><span>اتصال</span></a>
          <a class="qa-btn wa" [href]="wa(phone())" target="_blank" rel="noopener" aria-label="واتساب"><svg viewBox="0 0 24 24" fill="currentColor" width="19" height="19"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.16 8.16 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.98-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.48c-.16 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.16 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.22-.17-.47-.29Z" /></svg><span>واتساب</span></a>
          <span class="cust-acts-h">{{ cntOrders(orders().length) }} · آخر طلب {{ when(lastAt()) }}</span>
        </div>

        <div class="cust-kpis">
          <div><span>عدد الطلبات</span><b>{{ num(orders().length) }}</b></div>
          <div><span>إجمالي المصروف</span><b>{{ price(spent()) }}</b></div>
          <div><span>آخر طلب</span><b class="cust-kpi-d">{{ when(lastAt()) }}</b></div>
        </div>

        <section class="ds-card">
          <div class="ds-card-h"><h2><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" /></svg>طلباته</h2></div>
          @for (o of orders(); track o.id) {
            <a class="cust-ord" [routerLink]="['/admin/orders', o.id]">
              <div class="cust-ord-h">
                <b dir="ltr">#{{ o.order_no }}</b>
                <span class="lst-chip" [attr.data-s]="o.status">{{ statusLabel(o.status) }}</span>
              </div>
              <div class="cust-ord-m">{{ when(o.created_at) }} · {{ pay(o) }}</div>
              <div class="cust-ord-i">
                @for (l of o.items; track $index) {
                  <span>{{ num(l.q) }} × {{ l.name }}</span>
                }
              </div>
              <div class="cust-ord-t">
                <span>{{ cnt(o.items.length) }} · {{ price(o.total) }}</span>
              </div>
            </a>
          }
        </section>
      }
    </div>
  `,
})
export class AdminCustomer {
  private readonly route = inject(ActivatedRoute);
  readonly data = inject(AdminData);
  price = egp;
  num = n;
  wa = waHref;

  readonly phone = computed(() => String(this.route.snapshot.paramMap.get('phone') || ''));

  readonly orders = computed<AdminOrder[]>(() => {
    const key = this.phone().replace(/\D/g, '');
    return this.data
      .orders()
      .filter((o) => (o.phone || '').replace(/\D/g, '') === key)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  });

  readonly name = computed(() => this.orders()[0]?.customer_name || '');
  readonly spent = computed(() =>
    this.orders().filter((o) => o.status !== 'canceled').reduce((t, o) => t + Number(o.total || 0), 0)
  );
  readonly lastAt = computed(() => this.orders()[0]?.created_at || '');

  constructor() {
    this.data.ensure();
  }

  cntOrders(v: number): string {
    return `${n(v)} ${pl(v, 'طلب واحد', 'طلبين', 'طلبات', 'طلب')}`;
  }

  cnt(v: number): string {
    return `${n(v)} ${pl(v, 'عنصر', 'عنصرين', 'عناصر', 'عنصر')}`;
  }

  when(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return `${n(d.getDate())}/${n(d.getMonth() + 1)}/${n(d.getFullYear())}`;
  }

  pay(o: AdminOrder): string {
    if (o.payment_method === 'cod') return 'عند الاستلام';
    if (o.payment_method === 'vodafone') return 'فودافون كاش';
    if (o.payment_method === 'instapay') return 'إنستاباي';
    return o.payment_label || o.payment_method;
  }

  statusLabel(s: string): string {
    const m: Record<string, string> = {
      new: 'جديد', confirmed: 'مؤكد', preparing: 'بيتجهز', on_the_way: 'في الطريق', done: 'تم التسليم', canceled: 'ملغي',
    };
    return m[s] ?? s;
  }
}
