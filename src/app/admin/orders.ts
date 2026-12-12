import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Money } from '../ui/money';
import { waHref } from '../core/phone';
import { AdminData, AdminOrder } from './admin-data';
import { arWhen, egp, n } from '../core/format';
import { Toast } from '../core/toast';
import { supabase } from '../core/supabase';

@Component({
  selector: 'app-admin-orders',
  imports: [RouterLink, Money],
  template: `
    <div class="lst">
      <div class="lst-ban">
        <div class="lst-ban-w"></div>
        <div class="lst-ban-in">
          <div>
            <h1>الطلبات</h1>
            <p>كل طلب جاي من الموقع، وتفاصيله كاملة في صفحته</p>
          </div>
          <span class="lst-ban-ic"><img src="img/icons/orders.svg" alt="" /></span>
        </div>
      </div>

      <div class="lst-stat">
        @for (s of stats(); track s.k) {
          <div class="lst-stat-c">
            <span class="lst-stat-i" [attr.data-tone]="s.tone"><img [src]="'img/icons/' + s.icon + '.svg'" alt="" /></span>
            <b>{{ s.v }}</b>
            <span class="lst-stat-l">{{ s.l }}</span>
          </div>
        }
      </div>

      <div class="lst-tools">
        <div class="lst-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" width="17" height="17"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.6-3.6" /></svg>
          <input [value]="q()" (input)="onSearch(val($event))" placeholder="ابحث برقم الطلب أو اسم العميل أو الموبايل" />
        </div>
        <div class="lst-pills">
          @for (f of filters(); track f.id) {
            <button type="button" class="lst-pill" [class.on]="tab() === f.id" (click)="setTab(f.id)">
              {{ f.t }} <i>{{ f.c }}</i>
            </button>
          }
        </div>
      </div>

      <div class="lst-list">
        @if (!rows().length) {
          <div class="lst-empty">
            @if (!data.ordersTiles().all) {
              <b>مفيش طلبات لسه</b>
              أول ما عميل يعمل طلب من الموقع، هيظهر هنا في نفس اللحظة مع اسمه ورقمه
              وأصنافه والمبلغ، وطريقة الدفع، وصورة إيصال التحويل.
            } @else {
              <b>مفيش نتايج</b>
              جرّب كلمة بحث تانية أو اختار فلتر مختلف.
            }
          </div>
        }
        @for (o of rows(); track o.id) {
          <article class="lst-item" [class.open]="open() === o.id">
            <div class="lst-row" [routerLink]="['/admin/orders', o.id]" role="link" tabindex="0">
              <span class="lst-av">{{ initial(o.customer_name) }}</span>
              <span class="lst-main">
                <b class="ord-no" dir="ltr">#{{ o.order_no }}</b>
                <b class="lst-name">{{ o.customer_name }}</b>
                <em dir="ltr">{{ o.phone }}</em>
                <span class="lst-prod">{{ summary(o) }}</span>
                <span class="lst-when">{{ arWhen(o.created_at) }}</span>
                @if (courierName(o.courier_id)) {
                  <span class="lst-courier">الدليفري: <b>{{ courierName(o.courier_id) }}</b></span>
                } @else {
                  <span class="lst-courier none">من غير دليفري</span>
                }
              </span>
              <span class="lst-side">
                <span class="lst-total"><app-money [v]="o.total" /></span>
                <span class="lst-chip" [attr.data-s]="o.status">{{ statusLabel(o.status) }}</span>
              </span>
            </div>
            <div class="lst-quick"><span class="qa-row" (click)="$event.stopPropagation()">
                  <a class="qa-btn" [href]="'tel:' + o.phone" aria-label="اتصال"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><path d="M6.6 3.5h2.2l1.5 3.7-1.9 1.4a12.3 12.3 0 0 0 5.5 5.5l1.4-1.9 3.7 1.5v2.2a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" /></svg><span>اتصال</span></a>
                  <a class="qa-btn wa" [href]="wa(o.phone)" target="_blank" rel="noopener" aria-label="واتساب"><svg viewBox="0 0 24 24" fill="currentColor" width="17" height="17"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.16 8.16 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.98-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.48c-.16 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.16 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.22-.17-.47-.29Z" /></svg><span>واتساب</span></a>
                </span></div>
          </article>
        }
      </div>

      @if (data.ordersTotal() > 0) {
        <div class="pg">
          <span class="pg-info">صفحة {{ num(page()) }} من {{ num(pages()) }} · {{ num(data.ordersTotal()) }} طلب</span>
          <div class="pg-btns">
            <button type="button" class="pg-btn" [disabled]="page() <= 1" (click)="go(page() - 1)">السابق</button>
            <button type="button" class="pg-btn" [disabled]="page() >= pages()" (click)="go(page() + 1)">التالي</button>
          </div>
          <label class="pg-size">
            <span>في الصفحة</span>
            <select [value]="size()" (change)="setSize(val($event))">
              @for (s of sizes; track s) { <option [value]="s">{{ s }}</option> }
            </select>
          </label>
        </div>
      }
    </div>

    @if (openReceipt()) {
      <div class="adm-modal" (click)="closeReceipt()">
        <div class="adm-modal-in" (click)="$event.stopPropagation()">
          <header>
            <b>إيصال الطلب #{{ openReceipt()!.order_no }}</b>
            <button type="button" class="adm-modal-x" (click)="closeReceipt()">✕</button>
          </header>
          <div class="adm-modal-meta">
            <span>المبلغ المطلوب: <b>{{ price(openReceipt()!.total) }}</b></span>
            <span>المبلغ اللي العميل قال إنه حوّله: <b>{{ openReceipt()!.receipt_amount ? price(openReceipt()!.receipt_amount!) : 'مش مذكور' }}</b></span>
          </div>
          @if (receiptSrc()) {
            <img class="adm-modal-img" [src]="receiptSrc()!" alt="إيصال التحويل" />
            <a class="lst-act-i" style="margin-top:10px;display:inline-block" [href]="receiptSrc()!" target="_blank" rel="noopener">افتح بالحجم الكامل</a>
          } @else {
            <div class="adm-muted pad">بيتم تحميل الإيصال...</div>
          }
        </div>
      </div>
    }
  `,
})
export class AdminOrders {
  readonly data = inject(AdminData);
  private readonly toast = inject(Toast);

  price = egp;
  wa = waHref;
  num = n;
  arWhen = arWhen;

  readonly open = signal<string | null>(null);
  readonly couriers = signal<{ id: string; name: string }[]>([]);

  courierName(id?: string | null): string {
    if (!id) return '';
    return this.couriers().find((c) => c.id === id)?.name || '';
  }
  readonly tab = signal<string>('all');
  readonly q = signal('');
  readonly page = signal(1);
  readonly size = signal(20);
  readonly sizes = [10, 15, 20, 50, 100];
  readonly pages = computed(() => Math.max(1, Math.ceil(this.data.ordersTotal() / this.size())));
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  readonly openReceipt = signal<AdminOrder | null>(null);
  readonly receiptSrc = signal<string | null>(null);

  readonly statuses = [
    { id: 'new', t: 'جديد' },
    { id: 'confirmed', t: 'مؤكد' },
    { id: 'preparing', t: 'بيتجّهز' },
    { id: 'on_the_way', t: 'في الطريق' },
    { id: 'done', t: 'تم التسليم' },
    { id: 'canceled', t: 'ملغي' },
  ];

  private readonly tabs = [
    { id: 'all', t: 'الكل', test: () => true },
    { id: 'new', t: 'جديد', test: (o: AdminOrder) => o.status === 'new' },
    { id: 'preparing', t: 'بيتجّهز', test: (o: AdminOrder) => o.status === 'preparing' || o.status === 'confirmed' },
    { id: 'on_the_way', t: 'في الطريق', test: (o: AdminOrder) => o.status === 'on_the_way' },
    { id: 'done', t: 'تم التسليم', test: (o: AdminOrder) => o.status === 'done' },
    { id: 'canceled', t: 'ملغي', test: (o: AdminOrder) => o.status === 'canceled' },
  ];

  readonly filters = computed(() => {
    const c = this.data.ordersCounts();
    return this.tabs.map((t) => ({ id: t.id, t: t.t, c: c[t.id] ?? 0 }));
  });

  readonly stats = computed(() => {
    const t = this.data.ordersTiles();
    return [
      { k: 'all', icon: 'orders', tone: 'rose', v: n(t.all), l: 'كل الطلبات' },
      { k: 'paid', icon: 'cash', tone: 'mint', v: n(t.paid), l: 'مدفوعة أو مسلّمة' },
      { k: 'wait', icon: 'awaiting', tone: 'sand', v: n(t.wait), l: 'قيد الانتظار' },
    ];
  });

  readonly rows = computed(() => this.data.ordersPage());

  constructor() {
    void this.data.ensure();
    void this.reload();
    void this.loadCouriers();
  }

  /** أسماء الدليفري عشان كل طلب يبان مين وصّله. */
  private async loadCouriers() {
    if (!supabase) return;
    const { data } = await supabase.from('couriers').select('id,name');
    this.couriers.set(((data ?? []) as { id: string; name: string }[]).map((c) => ({ id: c.id, name: c.name })));
  }

  /** الحالة اللي بيبعتها الفلتر للسيرفر: تبويب «بيتجّهز» = مؤكد + بيتجّهز */
  private tabStatuses(): string[] | undefined {
    switch (this.tab()) {
      case 'new':
        return ['new'];
      case 'preparing':
        return ['preparing', 'confirmed'];
      case 'on_the_way':
        return ['on_the_way'];
      case 'done':
        return ['done'];
      case 'canceled':
        return ['canceled'];
      default:
        return undefined;
    }
  }

  async reload() {
    await this.data.loadOrders({ page: this.page(), size: this.size(), statuses: this.tabStatuses(), q: this.q() });
    void this.data.loadOrderCounts(this.q());
  }

  setTab(id: string) {
    if (this.tab() === id) return;
    this.tab.set(id);
    this.page.set(1);
    void this.reload();
  }

  go(p: number) {
    const next = Math.min(Math.max(1, p), this.pages());
    if (next === this.page()) return;
    this.page.set(next);
    void this.reload();
  }

  setSize(v: string) {
    const s = Number(v) || 20;
    if (s === this.size()) return;
    this.size.set(s);
    this.page.set(1);
    // العدد في الصفحة ما بيغيّرش الإحصائيات، فبنطلب الصفوف بس
    void this.data.loadOrders({ page: 1, size: s, statuses: this.tabStatuses(), q: this.q() });
  }

  onSearch(v: string) {
    this.q.set(v);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.page.set(1);
      void this.reload();
    }, 350);
  }

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  initial(name: string) {
    return (name || '؟').trim().charAt(0);
  }

  summary(o: AdminOrder) {
    const items = o.items ?? [];
    if (!items.length) return 'بدون أصناف';
    const first = `${this.num(items[0].q)} × ${items[0].name}`;
    return items.length > 1 ? `${first} + ${this.num(items.length - 1)} صنف تاني` : first;
  }

  statusLabel(s: string) {
    return this.statuses.find((x) => x.id === s)?.t ?? s;
  }

  payLabel(o: AdminOrder) {
    const m = o.payment_method;
    const base = m === 'vodafone' ? 'فودافون كاش' : m === 'instapay' ? 'إنستاباي' : 'عند الاستلام';
    return o.payment_label ? base + ' · ' + o.payment_label : base;
  }

  when(iso: string) {
    try {
      return new Intl.DateTimeFormat('ar-EG', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  toggle(o: AdminOrder) {
    this.open.set(this.open() === o.id ? null : o.id);
  }

  async view(o: AdminOrder) {
    this.openReceipt.set(o);
    this.receiptSrc.set(null);
    if (o.receipt_url) {
      const src = await this.data.receiptUrl(o.receipt_url);
      this.receiptSrc.set(src);
    }
  }

  closeReceipt() {
    this.openReceipt.set(null);
    this.receiptSrc.set(null);
  }

  async setStatus(o: AdminOrder, s: string) {
    const e = await this.data.setOrderStatus(o.id, s as AdminOrder['status']);
    this.toast.show(e ?? 'تم تحديث حالة الطلب');
  }
}
