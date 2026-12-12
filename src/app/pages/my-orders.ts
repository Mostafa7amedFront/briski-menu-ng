import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartBar } from '../ui/cart-bar';
import { ReceiptUpload } from '../ui/receipt-upload';
import { egp, n } from '../core/format';
import { STATUS_LABEL, SavedOrder, liveOrder, ordersByPhone, patchSaved, rejectReasons, savedOrders } from '../core/orders';

type PhoneHit = {
  id: string;
  order_no: string;
  created_at: string;
  status: string;
  total: number;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  coupon_code?: string | null;
  payment_method: string;
  items: { name: string; q: number; price: number }[];
};

@Component({
  selector: 'app-my-orders',
  imports: [CartBar, ReceiptUpload, RouterLink],
  template: `
    <div class="lst">
      <div class="lst-ban">
        <div class="lst-ban-w"></div>
        <div class="lst-ban-in">
          <div>
            <h1>طلباتي</h1>
            <p>تابع طلباتك من الموبايل ده<br />وتفاصيل كل طلب في صفحته</p>
          </div>
          <a class="lst-ban-back" routerLink="/" aria-label="رجوع">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><path d="M9 6l6 6-6 6" /></svg>
          </a>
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
          <input [value]="q()" (input)="q.set(val($event))" placeholder="ابحث برقم الطلب" />
        </div>
        <div class="lst-pills">
          @for (f of filters(); track f.id) {
            <button type="button" class="lst-pill" [class.on]="tab() === f.id" (click)="tab.set(f.id)">
              {{ f.t }} <i>{{ f.c }}</i>
            </button>
          }
        </div>
      </div>

      <div class="lst-list">
        @if (!rows().length) {
          <div class="lst-empty">
            @if (!list().length) {
              <b>لسه مفيش طلبات</b>
              أي طلب تعمله من الموبايل ده هيتسجل هنا وتقدر تتابع حالته.
            } @else {
              <b>مفيش نتايج</b>
              جرّب رقم طلب تاني أو اختار فلتر مختلف.
            }
          </div>
        }
        @for (o of rows(); track o.id) {
          <article class="lst-item" [class.open]="open() === o.id">
            <button type="button" class="lst-row" (click)="toggle(o.id)">
              <span class="lst-av"><img src="img/icons/orders.svg" alt="" /></span>
              <span class="lst-main">
                <b dir="ltr">{{ o.no }}</b>
                <em>{{ date(o.created) }}</em>
                <span class="lst-prod">{{ summary(o.lines) }}</span>
              </span>
              <span class="lst-side">
                <span class="lst-total">{{ price(o.total) }}</span>
                <span class="lst-chip" [attr.data-s]="o.status">{{ status(o.status) }}</span>
              </span>
            </button>

            @if (open() === o.id) {
              <div class="lst-det">
                @for (l of o.lines; track l.name) {
                  <div class="lst-line"><span>{{ num(l.q) }} × {{ l.name }}</span><b>{{ price(l.price * l.q) }}</b></div>
                }
                @if (o.delivery > 0) {
                  <div class="lst-line"><span>التوصيل</span><b>{{ price(o.delivery) }}</b></div>
                }
                @if (o.discount > 0) {
                  <div class="lst-line disc"><span>خصم</span><b>-{{ price(o.discount) }}</b></div>
                }
                <div class="lst-line t"><span>الإجمالي</span><span>{{ price(o.total) }}</span></div>
                <div class="lst-meta">
                  <span>الدفع: <b>{{ o.pay }}</b></span>
                  <span>العنوان: <b>{{ o.address }}</b></span>
                </div>
                @if (refreshing() === o.id) {
                  <p class="x-line">بنحدّث حالة الطلب…</p>
                }
                @if (o.method !== 'cod' && o.status === 'new') {
                  <app-receipt-upload [orderId]="o.id" [total]="o.total" />
                }
              </div>
            }
          </article>
        }
      </div>

      <div class="lst-tools" style="margin-top:14px">
        <b style="display:block;font-size:13.5px;color:var(--m);margin:2px 2px 8px">مش لاقي طلبك؟</b>
        <div class="lst-search">
          <input
            [value]="phone()"
            (input)="phone.set(val($event))"
            inputmode="tel"
            dir="ltr"
            placeholder="01XXXXXXXXX"
          />
          <button type="button" class="x-btn" (click)="search()" [disabled]="busy() || phone().trim().length < 8">
            {{ busy() ? 'بندوّر…' : 'دوّر' }}
          </button>
        </div>
        <p class="x-muted" style="margin:8px 2px 0">اكتب رقم الموبايل اللي طلبت بيه وهنجيب كل طلباته.</p>
        @if (searchMsg()) {
          <p class="x-line" [class.bad]="!hits().length">{{ searchMsg() }}</p>
        }
        @for (h of hitsNew(); track h.id) {
          <div class="lst-item" style="margin-top:8px">
            <div class="lst-row" style="cursor:default">
              <span class="lst-av"><img src="img/icons/orders.svg" alt="" /></span>
              <span class="lst-main">
                <b class="ord-no" dir="ltr">{{ h.order_no }}</b>
                <em>{{ date(h.created_at) }}</em>
                <span class="lst-prod">{{ summary(h.items) }}</span>
              </span>
              <span class="lst-side">
                <span class="lst-total">{{ price(h.total) }}</span>
                <span class="lst-chip" [attr.data-s]="h.status">{{ status(h.status) }}</span>
              </span>
            </div>
            <div class="lst-det">
              @for (l of h.items; track l.name) {
                <div class="lst-line"><span>{{ num(l.q) }} × {{ l.name }}</span><b>{{ price(l.price * l.q) }}</b></div>
              }
              @if (h.discount > 0) {
                <div class="lst-line disc">
                  <span>خصم{{ h.coupon_code ? ' (' + h.coupon_code + ')' : '' }}</span><b>-{{ price(h.discount) }}</b>
                </div>
              }
              <div class="lst-line t"><span>الإجمالي</span><span>{{ price(h.total) }}</span></div>
              @if (reasons()[h.id]) {
                <p class="ord-rej">اترفض الإيصال: {{ reasons()[h.id] }}</p>
              }
            </div>
          </div>
        }
      </div>
    </div>
    <app-cart-bar />
  `,
})
export class MyOrdersPage implements OnDestroy {
  readonly list = signal<SavedOrder[]>(savedOrders());
  readonly open = signal<string | null>(null);
  readonly refreshing = signal<string | null>(null);
  readonly tab = signal('all');
  readonly q = signal('');

  readonly phone = signal('');
  readonly hits = signal<PhoneHit[]>([]);
  readonly reasons = signal<Record<string, string>>({});
  readonly busy = signal(false);
  readonly searchMsg = signal('');

  /** نتايج البحث من غير الطلبات اللي ظاهرة فوق أصلاً */
  readonly hitsNew = computed(() => {
    const seen = new Set(this.list().map((o) => o.id));
    return this.hits().filter((h) => !seen.has(h.id));
  });

  price = egp;
  num = n;

  private readonly tabs = [
    { id: 'all', t: 'الكل', test: () => true },
    { id: 'live', t: 'شغال', test: (o: SavedOrder) => ['new', 'confirmed', 'preparing', 'on_the_way'].includes(o.status) },
    { id: 'on_the_way', t: 'في الطريق', test: (o: SavedOrder) => o.status === 'on_the_way' },
    { id: 'done', t: 'تم التسليم', test: (o: SavedOrder) => o.status === 'done' },
    { id: 'canceled', t: 'ملغي', test: (o: SavedOrder) => o.status === 'canceled' },
  ];

  readonly stats = computed(() => {
    const all = this.list();
    const way = all.filter((o) => ['new', 'confirmed', 'preparing', 'on_the_way'].includes(o.status)).length;
    const done = all.filter((o) => o.status === 'done').length;
    return [
      { k: 'all', icon: 'orders', tone: 'rose', v: n(all.length), l: 'كل طلباتي' },
      { k: 'way', icon: 'units', tone: 'sand', v: n(way), l: 'شغال على طلبي' },
      { k: 'done', icon: 'cash', tone: 'mint', v: n(done), l: 'تم التسليم' },
    ];
  });

  readonly filters = computed(() => {
    const all = this.list();
    return this.tabs.map((t) => ({ id: t.id, t: t.t, c: all.filter((o) => t.test(o)).length }));
  });

  readonly rows = computed(() => {
    const term = this.q().trim().toLowerCase();
    const tab = this.tabs.find((t) => t.id === this.tab()) ?? this.tabs[0];
    return this.list().filter((o) => {
      if (!tab.test(o)) return false;
      if (!term) return true;
      return `${o.no}`.toLowerCase().includes(term);
    });
  });

  summary(lines: { name: string; q: number }[]) {
    if (!lines?.length) return 'بدون أصناف';
    const first = `${this.num(lines[0].q)} × ${lines[0].name}`;
    return lines.length > 1 ? `${first} + ${this.num(lines.length - 1)} صنف تاني` : first;
  }

  status(s: string) {
    return STATUS_LABEL[s] ?? s;
  }

  date(iso: string) {
    try {
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  /** لما العميل يفتح الطلب بنجيب حالته الحقيقية من الداتابيز. */
  async toggle(id: string) {
    this.open.set(this.open() === id ? null : id);
    if (this.open() !== id) return;
    this.refreshing.set(id);
    const row = await liveOrder(id);
    this.refreshing.set(null);
    if (row) {
      patchSaved(id, { status: row.status, no: row.order_no ?? undefined });
      this.list.set(savedOrders());
    }
  }

  private readonly POLL_MS = 4000;
  private timer: ReturnType<typeof setInterval> | null = null;
  private inFlight = false;
  private readonly onVisible = () => {
    if (document.visibilityState === 'visible') this.refreshLive();
  };

  constructor() {
    this.refreshLive();
    this.timer = setInterval(() => {
      if (document.visibilityState === 'visible') this.refreshLive();
    }, this.POLL_MS);
    document.addEventListener('visibilitychange', this.onVisible);
    window.addEventListener('focus', this.onVisible);
  }

  ngOnDestroy() {
    if (this.timer) clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.onVisible);
    window.removeEventListener('focus', this.onVisible);
  }

  /** بنجيب حالة الطلبات الحقيقية من السيرفر كل شوية، وأول ما التاب يرجع يشتغل. */
  async refreshLive() {
    if (this.inFlight) return;
    const saved = this.list();
    const phones = [
      ...new Set(
        [
          ...saved.map((o) => (o.phone || '').trim()),
          ...(this.hits().length ? [this.phone().trim()] : []),
        ].filter(Boolean),
      ),
    ];
    if (!phones.length) return;
    this.inFlight = true;
    try {
      const live = new Map<string, any>();
      await Promise.all(
        phones.map(async (p) => {
          for (const r of await ordersByPhone(p)) live.set(r.id, r);
        }),
      );
      if (!live.size) return;
      let changed = false;
      for (const o of saved) {
        const r = live.get(o.id);
        if (!r) continue;
        const status = (r.status || '') as string;
        const no = (r.order_no || '') as string;
        if (status && status !== o.status) {
          patchSaved(o.id, { status });
          changed = true;
        } else if (no && no !== o.no) {
          patchSaved(o.id, { no });
          changed = true;
        }
      }
      if (changed) this.list.set(savedOrders());
      const hits = this.hits();
      if (hits.length) {
        let hitsChanged = false;
        const next = hits.map((h) => {
          const r = live.get(h.id);
          if (r && r.status && r.status !== h.status) {
            hitsChanged = true;
            return { ...h, status: r.status as string };
          }
          return h;
        });
        if (hitsChanged) this.hits.set(next);
      }
    } finally {
      this.inFlight = false;
    }
  }

  async search() {
    this.busy.set(true);
    this.searchMsg.set('');
    const rows = await ordersByPhone(this.phone().trim());
    this.reasons.set(await rejectReasons(this.phone().trim()));
    this.busy.set(false);
    this.hits.set(rows as PhoneHit[]);
    this.searchMsg.set(rows.length ? `لقينا ${n(rows.length)} طلب على الرقم ده` : 'مفيش طلبات على الرقم ده');
  }
}
