import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { supabase } from '../core/supabase';
import { egp, n, pl } from '../core/format';
import { waHref } from '../core/phone';

type C = { id: string; name: string; phone: string; email: string; plate?: string | null; is_active: boolean };
type O = {
  id: string;
  order_no: string;
  customer_name: string;
  phone: string;
  address: string;
  total: number;
  status: string;
  payment_method: string;
  created_at: string;
};

/**
 * بروفايل الدليفري في الأدمن — بنفس تخطيط وكروت صفحة العميل:
 * هيدر + أزرار تواصل + أرقام + كروت الطلبات.
 */
@Component({
  selector: 'app-admin-courier-profile',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>{{ c()?.name || 'دليفري' }}</h1>
          <p class="adm-sub" dir="ltr">{{ c()?.phone }}@if (c()?.plate) { · {{ c()?.plate }} }</p>
        </div>
        <a class="ds-btn sm" routerLink="/admin/delivery">رجوع</a>
      </div>

      @if (!c()) {
        <div class="cust-empty"><b>مفيش دليفري بالرقم ده</b><span>ارجع لقايمة الدليفري واختار واحد تاني.</span></div>
      } @else {
        <div class="cust-acts">
          <a class="qa-btn" [href]="'tel:' + (c()?.phone || '')" aria-label="اتصال">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M6.6 3.5h2.2l1.5 3.7-1.9 1.4a12.3 12.3 0 0 0 5.5 5.5l1.4-1.9 3.7 1.5v2.2a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" /></svg>
            <span>اتصال</span>
          </a>
          <a class="qa-btn wa" [href]="wa(c()?.phone || '')" target="_blank" rel="noopener" aria-label="واتساب">
            <svg viewBox="0 0 24 24" fill="currentColor" width="19" height="19"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.16 8.16 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.98-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.48c-.16 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.16 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.22-.17-.47-.29Z" /></svg>
            <span>واتساب</span>
          </a>
          <span class="cust-acts-h">
            {{ inHand().length ? 'في مشوار · ' + n(inHand().length) : 'فاضي دلوقتي' }}
          </span>
        </div>

        <div class="cust-kpis">
          <div><span>طلبات في إيده</span><b>{{ num(inHand().length) }}</b></div>
          <div><span>وصّل</span><b>{{ num(done().length) }}</b></div>
          <div><span>كاش محصّل</span><b class="cust-kpi-d">{{ price(cash()) }}</b></div>
        </div>

        <div class="prof-tabs">
          <button type="button" [class.on]="tab() === 'now'" (click)="tab.set('now')">طلبات في إيده <i>{{ num(inHand().length) }}</i></button>
          <button type="button" [class.on]="tab() === 'done'" (click)="tab.set('done')">طلبات وصلها <i>{{ num(done().length) }}</i></button>
        </div>

        <label class="prof-search">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
          <input type="search" placeholder="دور برقم الطلب أو اسم العميل" [value]="q()" (input)="q.set(val($event))" aria-label="دور برقم الطلب أو اسم العميل" />
        </label>

        @if (tab() === 'now') {
          <section class="ds-card">
          @for (o of inHandF(); track o.id) {
            <a class="cust-ord" [routerLink]="['/admin/orders', o.id]">
              <div class="cust-ord-h">
                <b class="ord-no" dir="ltr">#{{ o.order_no }}</b>
                <span class="lst-chip" [attr.data-s]="o.status">{{ label(o.status) }}</span>
              </div>
              <div class="cust-ord-m">{{ o.customer_name }} · {{ when(o.created_at) }}</div>
              <div class="cust-ord-i"><span>{{ o.address }}</span></div>
              <div class="cust-ord-t">
                <span>{{ pay(o.payment_method) }} · {{ price(o.total) }}</span>
              </div>
            </a>
          }
          @if (!inHand().length) {
            <p class="adm-muted">مفيش طلبات في إيده دلوقتي.</p>
          }
          </section>
        } @else {
          <section class="ds-card">
          @for (o of doneF(); track o.id) {
            <a class="cust-ord" [routerLink]="['/admin/orders', o.id]">
              <div class="cust-ord-h">
                <b class="ord-no" dir="ltr">#{{ o.order_no }}</b>
                <span class="lst-chip" [attr.data-s]="o.status">{{ label(o.status) }}</span>
              </div>
              <div class="cust-ord-m">{{ o.customer_name }} · {{ when(o.created_at) }}</div>
              <div class="cust-ord-i"><span>{{ o.address }}</span></div>
              <div class="cust-ord-t">
                <span>{{ pay(o.payment_method) }} · {{ price(o.total) }}</span>
              </div>
            </a>
          }
          @if (!done().length) {
            <p class="adm-muted">لسه مفيش طلبات متسلّمة.</p>
          }
          </section>
        }
      }
    </div>
  `,
})
export class AdminCourierProfile {
  private readonly route = inject(ActivatedRoute);
  readonly c = signal<C | null>(null);
  readonly tab = signal<'now' | 'done'>('now');
  readonly q = signal('');
  val(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }
  private hit(o: O): boolean {
    const s = this.q().trim().toLowerCase();
    if (!s) return true;
    return (o.order_no + ' ' + o.customer_name + ' ' + o.phone).toLowerCase().includes(s);
  }
  readonly inHandF = computed(() => this.inHand().filter((o) => this.hit(o)));
  readonly doneF = computed(() => this.done().filter((o) => this.hit(o)));
  readonly orders = signal<O[]>([]);
  price = egp;
  n = n;
  num = n;
  wa = waHref;

  readonly inHand = computed(() =>
    this.orders().filter((o) => ['new', 'confirmed', 'preparing', 'on_the_way'].includes(o.status))
  );
  readonly done = computed(() => this.orders().filter((o) => o.status === 'done'));
  readonly cash = computed(() =>
    this.done()
      .filter((o) => o.payment_method === 'cod')
      .reduce((t, o) => t + Number(o.total || 0), 0)
  );

  constructor() {
    void this.load();
  }

  async load() {
    if (!supabase) return;
    const id = this.route.snapshot.paramMap.get('id') || '';
    const c = await supabase.from('couriers').select('*').eq('id', id).maybeSingle();
    if (c.data) this.c.set(c.data as C);
    const o = await supabase
      .from('orders')
      .select('id,order_no,customer_name,phone,address,total,status,payment_method,created_at')
      .eq('courier_id', id)
      .order('created_at', { ascending: false })
      .limit(80);
    this.orders.set((o.data ?? []) as O[]);
  }

  label(s: string): string {
    const m: Record<string, string> = {
      new: 'جديد',
      confirmed: 'تم الاستلام',
      preparing: 'تم الاستلام',
      on_the_way: 'في الطريق',
      done: 'تم توصيله',
      canceled: 'ملغي',
    };
    return m[s] ?? s;
  }

  pay(p: string): string {
    return p === 'cod' ? 'كاش عند التسليم' : p === 'vodafone' ? 'فودافون كاش' : 'إنستاباي';
  }

  when(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return `${n(d.getDate())}/${n(d.getMonth() + 1)}/${n(d.getFullYear())}`;
  }
}
