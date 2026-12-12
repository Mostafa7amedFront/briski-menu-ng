import {
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { supabase } from '../core/supabase';
import { egp, n } from '../core/format';
import { AdminAuth } from '../admin/admin-auth';
import { Push } from '../core/push';
import { Money } from '../ui/money';

type Row = {
  id: string;
  order_no: string;
  customer_name: string;
  phone: string;
  address: string;
  total: number;
  payment_method: string;
  status: string;
  delivered_at?: string | null;
  items?: { name: string; q: number; price: number }[];
  subtotal?: number | null;
  delivery_fee?: number | null;
  receipt_url?: string | null;
  lat?: number | null;
  lng?: number | null;
  created_at: string;
  courier_id?: string | null;
};

type Courier = { id: string; name: string };

/**
 * شاشة الكاشير: صفحة مستقلة تمامًا (مش جوه اللوحة ولا الموقع).
 * ليها هيدرها وشكلها، وبس اللي محتاجاه: الطلبات الجاية وتأكيد استلامها.
 */
@Component({
  selector: 'app-cashier-page',
  imports: [Money],
  template: `
    <div class="cs2">
      <header class="cs2-head">
        <div class="cs2-brand">
          <img src="img/logo.jpg" alt="بريسكي" />
          <span class="cs2-role">كاشير</span>
        </div>
        <span class="cs2-live" [class.on]="live()">{{ live() ? 'متصل' : 'بيحاول يتصل' }}</span>
        <button class="role-av" type="button" (click)="menu.set(!menu())" [attr.aria-expanded]="menu()" aria-label="حسابي">
          {{ initial() }}
        </button>
        @if (menu()) {
          <div class="adm-menu-scrim" (click)="menu.set(false)"></div>
          <div class="adm-menu role-menu" role="menu">
            <div class="adm-menu-me">
              <b>{{ name() || 'الكاشير' }}</b>
              <em dir="ltr">{{ email() || '—' }}</em>
            </div>
            <a class="adm-menu-i" routerLink="/cashier/profile" (click)="menu.set(false)">حسابي</a>
            <a class="adm-menu-i" href="/" target="_blank" rel="noopener" (click)="menu.set(false)">الموقع</a>
            <button class="adm-menu-i out" type="button" (click)="menu.set(false); out()">خروج</button>
          </div>
        }
      </header>

      <div class="cs2-nums">
        <div class="cs2-num">
          <span>طلبات مستنية</span>
          <b>{{ num(waiting().length) }}</b>
        </div>
        <div class="cs2-num">
          <span>استلمتها النهاردة</span>
          <b>{{ num(doneToday()) }}</b>
        </div>
        <div class="cs2-num">
          <span>إجمالي المبيعات</span>
          <b><app-money [v]="totalToday()" /></b>
        </div>
      </div>

      @if (flash()) {
        <div class="cs2-flash">{{ flash() }}</div>
      }

      <div class="cs2-wrap">
        <div class="cs2-bar">
          <div class="cs2-search">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              width="18"
              height="18"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.2-3.2" />
            </svg>
            <input placeholder="دوّر برقم الطلب" [value]="q()" (input)="q.set(val($event))" />
          </div>
          <div class="cv-tabs">
            <button
              type="button"
              class="cv-tab"
              [class.on]="tab() === 'in'"
              (click)="tab.set('in')"
            >
              الطلبات الجاية <span>{{ num(inCount()) }}</span>
            </button>
            <button
              type="button"
              class="cv-tab"
              [class.on]="tab() === 'out'"
              (click)="tab.set('out')"
            >
              استلمتها <span>{{ num(outCount()) }}</span>
            </button>
          </div>
        </div>

        @for (o of list(); track o.id) {
          <article class="cv-card cash" [attr.data-s]="o.status" (click)="open(o)">
            <div class="cv-top">
              <span class="cv-chip" [attr.data-s]="o.status">
                <i aria-hidden="true"></i>
                {{ label(o.status) }}
              </span>
              <span class="cv-no ord-no" dir="ltr">#{{ o.order_no }}</span>
            </div>

            <div class="cv-main">
              <b class="cv-name">{{ o.customer_name }}</b>
              <span class="cv-total"
                ><em>الإجمالي</em><b>{{ price(o.total) }}</b></span
              >
            </div>

            <p class="cv-addr">
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                stroke-width="1.9"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z" />
                <circle cx="12" cy="10" r="2.4" />
              </svg>
              <span>{{ o.address }}</span>
            </p>

            <div class="cv-foot">
              <span class="cv-pay" [attr.data-p]="o.payment_method">{{
                pay(o.payment_method)
              }}</span>
              @if (o.courier_id) {
                <span class="cs2-courier">{{ courierName(o.courier_id) || 'كوري' }}</span>
              }
              <span class="cs2-time">{{ time(o.created_at) }}</span>
            </div>

            <div class="cs2-acts-wrap" (click)="$event.stopPropagation()">
              @if (o.status === 'pending_payment' && payStation) {
                @if (shot(o)) {
                  <a class="cs2-shot" [href]="shot(o)" target="_blank" rel="noopener">
                    <img [src]="shot(o)" alt="إيصال التحويل" />
                    <em>افتح الإيصال بحجمه</em>
                  </a>
                } @else {
                  <div class="cs2-noshot">بيتم تحميل الإيصال…</div>
                }
                @if (rejOpen() === o.id) {
                  <input
                    class="cs2-in"
                    placeholder="سبب الرفض (بيوصل للعميل)"
                    [value]="why()"
                    (input)="why.set(val($event))"
                  />
                  <div class="cs2-acts">
                    <button
                      type="button"
                      class="cs2-btn"
                      [disabled]="busy() === o.id || why().trim().length < 3"
                      (click)="reject(o)"
                    >
                      تأكيد الرفض
                    </button>
                    <button type="button" class="cs2-btn ghost" (click)="rejOpen.set('')">
                      إلغاء
                    </button>
                  </div>
                } @else {
                  <div class="cs2-acts">
                    <button
                      type="button"
                      class="cs2-btn"
                      [disabled]="busy() === o.id"
                      (click)="approve(o)"
                    >
                      {{ busy() === o.id ? 'بيتحفظ…' : 'تأكيد الدفع' }}
                    </button>
                    <button
                      type="button"
                      class="cs2-btn ghost"
                      [disabled]="busy() === o.id"
                      (click)="rejOpen.set(o.id)"
                    >
                      رفض
                    </button>
                  </div>
                }
              } @else if (o.status === 'new') {
                <div class="cs2-acts">
                  @if (o.lat && o.lng) {
                    <a
                      class="cs2-btn ghost"
                      [href]="
                        'https://www.google.com/maps/search/?api=1&query=' + o.lat + ',' + o.lng
                      "
                      target="_blank"
                      rel="noopener"
                    >
                      مكان الطلب
                    </a>
                  }
                  <button
                    type="button"
                    class="cs2-btn"
                    [disabled]="busy() === o.id"
                    (click)="received(o)"
                  >
                    {{ busy() === o.id ? 'بيتحفظ…' : 'استلمت الطلب' }}
                  </button>
                </div>
              } @else {
                <div class="cs2-acts">
                  <span class="cs2-ok">{{
                    o.status === 'done' ? 'اتسلّم ✓' : 'تم استلام الطلب ✓'
                  }}</span>
                </div>
              }
            </div>
          </article>
        }

        @if (!list().length) {
          <div class="cs2-empty">
            <b>مفيش طلبات في القسم ده</b>
            <span>أول ما يوصل طلب هيظهر هنا على طول، ومن غير ما تعمل تحديث.</span>
          </div>
        }

        @if (sel(); as o) {
          <div class="sh-back" (click)="close()"></div>
          <section
            class="sh"
            role="dialog"
            aria-modal="true"
            [attr.aria-label]="'طلب ' + o.order_no"
          >
            <div class="sh-grab"></div>

            <header class="sh-top">
              <div>
                <b class="ord-no" dir="ltr">#{{ o.order_no }}</b>
                <span class="cv-chip" [attr.data-s]="o.status">
                  <i aria-hidden="true"></i>
                  {{ label(o.status) }}
                </span>
              </div>
              <button type="button" class="sh-x" (click)="close()" aria-label="قفل">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </header>

            <div class="sh-body">
              <div class="sh-cust">
                <div class="sh-cust-main">
                  <b>{{ o.customer_name }}</b>
                  <span class="sh-ic-acts">
                    <a class="sh-ic" [href]="'tel:' + o.phone" aria-label="اتصال">
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6.6 3.5h2.2l1.5 3.7-1.9 1.4a12.3 12.3 0 0 0 5.5 5.5l1.4-1.9 3.7 1.5v2.2a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" /></svg>
                    </a>
                    <a class="sh-ic wa" [href]="wa(o.phone)" target="_blank" rel="noopener" aria-label="واتساب">
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.16 8.16 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Z" /></svg>
                    </a>
                  </span>
                </div>
                <p class="sh-addr">{{ o.address }}</p>
              </div>

              <!-- زرار الخريطة زي شاشة الدليفري: بيبان دايمًا ويفتح العنوان لو مفيش إحداثيات -->
              <a class="sh-map-open" [href]="maps(o)" target="_blank" rel="noopener">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z" />
                  <circle cx="12" cy="10" r="2.6" />
                </svg>
                عرض في الخريطة
              </a>

              <div class="sh-bill">
                <b class="sh-bill-h">أصناف الطلب</b>
                @for (l of o.items ?? []; track $index) {
                  <div class="sh-bill-row">
                    <span class="sh-bill-n"><i>{{ num(l.q) }}×</i> {{ l.name }}</span>
                    <span class="sh-bill-p"><app-money [v]="l.q * l.price" /></span>
                  </div>
                }
                <div class="sh-bill-sep"></div>
                <div class="sh-bill-row sub">
                  <span>المجموع</span>
                  <span><app-money [v]="subtotalOf(o)" /></span>
                </div>
                <div class="sh-bill-row sub">
                  <span>التوصيل</span>
                  <span><app-money [v]="deliveryOf(o)" /></span>
                </div>
                <div class="sh-bill-row grand">
                  <span>الإجمالي</span>
                  <span><app-money [v]="o.total" /></span>
                </div>
              </div>

              <div class="sh-deliver">
                <div class="sh-deliver-h">
                  <b>التوصيل</b>
                  <span class="sh-assigned">{{ o.courier_id ? (courierName(o.courier_id) || 'كوري') : 'من غير دليفري' }}</span>
                </div>
                @if (o.status !== 'done' && o.status !== 'canceled') {
                  <div class="sh-couriers">
                    @for (c of couriers(); track c.id) {
                      <button
                        type="button"
                        class="sh-cour"
                        [class.on]="o.courier_id === c.id"
                        [disabled]="busy() === o.id"
                        (click)="assign(o, c.id)"
                      >
                        <b>{{ c.name }}</b>
                        <em>{{ busyOf(c.id) ? 'مشغول · ' + busyOf(c.id) : 'فاضي' }}</em>
                      </button>
                    }
                    @if (!couriers().length) {
                      <span class="sh-none">مفيش دليفري متسجلين لسه.</span>
                    }
                  </div>
                }
              </div>

            </div>

            <div class="sh-foot">
              <div class="sh-total">
                <span>{{ pay(o.payment_method) }}</span>
                <b>{{ price(o.total) }}</b>
              </div>

              <div class="cs2-acts">
                @if (o.status === 'pending_payment') {
                  <button
                    type="button"
                    class="cs2-btn"
                    [disabled]="busy() === o.id"
                    (click)="approve(o)"
                  >
                    تأكيد الدفع
                  </button>
                  <button
                    type="button"
                    class="cs2-btn ghost"
                    [disabled]="busy() === o.id"
                    (click)="reject(o)"
                  >
                    رفض
                  </button>
                } @else if (o.status === 'new') {
                  <button
                    type="button"
                    class="cs2-btn"
                    [disabled]="busy() === o.id"
                    (click)="received(o)"
                  >
                    استلمت الطلب
                  </button>
                } @else {
                  <span class="cs2-ok">{{
                    o.status === 'done' ? 'اتسلّم ✓' : 'تم استلام الطلب ✓'
                  }}</span>
                }
              </div>
            </div>
          </section>
        }
      </div>
    </div>
  `,
})
export class CashierPage implements OnDestroy {
  private readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);
  private readonly push = inject(Push);

  readonly rows = signal<Row[]>([]);
  readonly busy = signal<string | null>(null);
  readonly flash = signal('');
  /** محطة تأكيد الدفع: متوقفة لحد ما تتأكد */
  protected readonly payStation = true;
  readonly rejOpen = signal('');
  readonly why = signal('');
  readonly shots = signal<Record<string, string>>({});
  readonly name = signal('');
  readonly menu = signal(false);
  readonly email = this.auth.email;
  readonly initial = computed(() => (this.name() || 'ك').trim().charAt(0).toUpperCase());
  readonly live = signal(false);
  readonly couriers = signal<Courier[]>([]);
  readonly courierBusy = signal<Record<string, number>>({});
  price = egp;
  num = n;

  private timer: ReturnType<typeof setInterval> | null = null;
  private chan: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;

  readonly sel = signal<Row | null>(null);
  readonly tab = signal<'in' | 'out'>('in');
  readonly q = signal('');
  readonly pending = computed(() => this.rows().filter((r) => r.status === 'pending_payment'));
  readonly waiting = computed(() =>
    this.rows().filter((r) => r.status === 'new' || r.status === 'pending_payment'),
  );
  readonly finished = computed(() =>
    this.rows().filter((r) => r.status === 'confirmed' || r.status === 'done'),
  );
  readonly inCount = computed(() => this.waiting().length);
  readonly outCount = computed(() => this.finished().length);
  readonly list = computed(() => {
    const base = this.tab() === 'in' ? this.waiting() : this.finished();
    const t = this.q().trim().replace(/^#/, '').toLowerCase();
    if (!t) return base;
    return base.filter(
      (r) =>
        r.order_no.toLowerCase().includes(t) ||
        (r.customer_name || '').toLowerCase().includes(t) ||
        (r.phone || '').includes(t),
    );
  });

  label(s: string): string {
    const m: Record<string, string> = {
      pending_payment: 'مستني تأكيد الدفع',
      new: 'جديد',
      confirmed: 'تم الاستلام',
      preparing: 'بيتجّهز',
      on_the_way: 'في الطريق',
      done: 'تم التسليم',
      canceled: 'ملغي',
    };
    return m[s] ?? s;
  }
  readonly taken = computed(() => this.rows().filter((r) => r.status === 'confirmed'));

  private readonly mapFrame = viewChild<ElementRef<HTMLIFrameElement>>('mapFrame');

  constructor() {
    void this.boot();
    effect(() => {
      const el = this.mapFrame()?.nativeElement;
      const o = this.sel();
      if (!el) return;
      if (o && o.lat && o.lng) el.setAttribute('src', this.mapSrc(o));
      else el.removeAttribute('src');
    });
  }

  open(o: Row) {
    this.sel.set(o);
  }

  close() {
    this.sel.set(null);
  }

  maps(o: Row): string {
    if (o.lat && o.lng)
      return `https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address)}`;
  }

  mapSrc(o: Row): string {
    if (!o.lat || !o.lng) return '';
    const d = 0.004;
    const box = [o.lng - d, o.lat - d, o.lng + d, o.lat + d].map((v) => v.toFixed(6)).join(',');
    return `https://www.openstreetmap.org/export/embed.html?bbox=${box}&layer=mapnik&marker=${o.lat},${o.lng}`;
  }

  wa(phone: string): string {
    const digits = String(phone || '').replace(/\D/g, '');
    const intl = digits.startsWith('0') ? '2' + digits : digits;
    return `https://wa.me/${intl}`;
  }

  ngOnDestroy() {
    if (this.timer) clearInterval(this.timer);
    if (this.chan && supabase) void supabase.removeChannel(this.chan);
  }

  private async boot() {
    this.name.set(await this.auth.displayName());
    await this.load();
    // اشتراك الإشعارات مربوط بالدور: البوش بتاع الكاشير بيروح لشاشة الكاشير
    void this.push.init('cashier');
    this.watch();
    this.timer = setInterval(() => void this.load(), 30000);
  }

  private watch() {
    if (!supabase) return;
    this.chan = supabase
      .channel('cashier-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        this.live.set(true);
        void this.load();
      })
      .subscribe((s) => this.live.set(s === 'SUBSCRIBED'));
  }

  async load() {
    if (!supabase) return;
    const { data } = await supabase
      .from('orders')
      .select(
        'id,order_no,customer_name,phone,address,total,payment_method,status,receipt_url,lat,lng,created_at,delivered_at,courier_id,items,subtotal,delivery_fee',
      )
      .in('status', ['pending_payment', 'new', 'confirmed', 'done'])
      .order('created_at', { ascending: true })
      .limit(40);
    this.rows.set((data ?? []) as Row[]);
    void this.loadShots();
    void this.loadCouriers();
  }

  /** الدليفري وحالتهم: مين فاضي ومين في مشوار، عشان الكاشير يسند بسرعة */
  private async loadCouriers() {
    if (!supabase) return;
    const c = await supabase.from('couriers').select('id,name').eq('is_active', true);
    this.couriers.set((c.data ?? []) as Courier[]);
    const b = await supabase
      .from('orders')
      .select('courier_id')
      .in('status', ['confirmed', 'preparing', 'on_the_way'])
      .not('courier_id', 'is', null)
      .limit(500);
    const counts: Record<string, number> = {};
    for (const r of (b.data ?? []) as { courier_id: string }[]) {
      counts[r.courier_id] = (counts[r.courier_id] || 0) + 1;
    }
    this.courierBusy.set(counts);
  }

  courierName(id?: string | null): string {
    if (!id) return '';
    return this.couriers().find((c) => c.id === id)?.name ?? '';
  }

  busyOf(id: string): number {
    return this.courierBusy()[id] || 0;
  }

  /** إسناد أو تحويل الطلب لدليفري — الكاشير مسموح له بالإسناد */
  async assign(o: Row, courierId: string | null) {
    if (!supabase || this.busy()) return;
    this.busy.set(o.id);
    const { error } = await supabase
      .from('orders')
      .update({ courier_id: courierId, assigned_at: new Date().toISOString() })
      .eq('id', o.id);
    this.busy.set(null);
    if (error) {
      this.say('مقدرناش نسند الطلب، جرّب تاني');
      return;
    }
    const patch = (r: Row) => (r.id === o.id ? { ...r, courier_id: courierId } : r);
    this.rows.set(this.rows().map(patch));
    const cur = this.sel();
    if (cur && cur.id === o.id) this.sel.set({ ...cur, courier_id: courierId });
    this.say(courierId ? 'تم إسناد الطلب للدليفري' : 'اتشال الإسناد');
    void this.loadCouriers();
  }

  /** لينك مؤقت لصورة الإيصال (الباكت خاص) */
  private async loadShots() {
    if (!supabase) return;
    const have = this.shots();
    const todo = this.rows().filter(
      (r) => r.status === 'pending_payment' && r.receipt_url && !have[r.id],
    );
    if (!todo.length) return;
    const next = { ...have };
    for (const r of todo) {
      const { data } = await supabase.storage
        .from('receipts')
        .createSignedUrl(r.receipt_url as string, 900);
      if (data?.signedUrl) next[r.id] = data.signedUrl;
    }
    this.shots.set(next);
  }

  /** مجموع الأصناف قبل التوصيل */
  subtotalOf(o: Row): number {
    if (o.subtotal != null) return Number(o.subtotal);
    return (o.items ?? []).reduce((t, l) => t + Number(l.q || 0) * Number(l.price || 0), 0);
  }

  /** التوصيل = الإجمالي − المجموع */
  deliveryOf(o: Row): number {
    if (o.delivery_fee != null) return Number(o.delivery_fee);
    return Math.max(0, Math.round(Number(o.total || 0) - this.subtotalOf(o)));
  }

  shot(o: Row): string {
    return this.shots()[o.id] ?? '';
  }

  /** الكاشير بيكدّ الدفع بنفسه */
  async approve(o: Row) {
    if (!supabase || this.busy()) return;
    this.busy.set(o.id);
    const { error } = await supabase
      .from('orders')
      .update({ status: 'confirmed', reject_reason: null })
      .eq('id', o.id);
    this.busy.set(null);
    if (error) {
      this.say('مقدرناش نأكد الدفع، جرّب تاني');
      return;
    }
    this.rows.set(this.rows().map((r) => (r.id === o.id ? { ...r, status: 'confirmed' } : r)));
    this.say('اتأكد الدفع والطلب دخل قايمة الطلبات');
  }

  /** رفض الإيصال: الطلب يتلغي والسبب بيوصل للعميل */
  async reject(o: Row) {
    const why = this.why().trim();
    if (!supabase || this.busy() || why.length < 3) return;
    this.busy.set(o.id);
    const { error } = await supabase
      .from('orders')
      .update({ status: 'canceled', reject_reason: why })
      .eq('id', o.id);
    this.busy.set(null);
    if (error) {
      this.say('مقدرناش نرفض، جرّب تاني');
      return;
    }
    this.rejOpen.set('');
    this.why.set('');
    this.rows.set(this.rows().filter((r) => r.id !== o.id));
    this.say('اترفض الإيصال والسبب بيوصل للعميل');
  }

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  /** يوم التسليم نفسه (وبدون تاريخ تسليم بنرجع لتاريخ الإنشاء) */
  private doneDay(r: Row): string {
    return String(r.delivered_at || r.created_at || '').slice(0, 10);
  }

  /** الطلبات اللي اتسلّمت النهاردة */
  doneToday(): number {
    const d = new Date().toISOString().slice(0, 10);
    return this.rows().filter((r) => r.status === 'done' && this.doneDay(r) === d).length;
  }

  /** إجمالي مبيعات النهاردة = مجموع الطلبات اللي اتسلّمت النهاردة */
  totalToday(): number {
    const d = new Date().toISOString().slice(0, 10);
    return this.rows()
      .filter((r) => r.status === 'done' && this.doneDay(r) === d)
      .reduce((t, r) => t + Number(r.total || 0), 0);
  }

  async received(o: Row) {
    if (!supabase || this.busy()) return;
    this.busy.set(o.id);
    const { error } = await supabase.from('orders').update({ status: 'confirmed' }).eq('id', o.id);
    this.busy.set(null);
    if (error) {
      this.say('مقدرناش نسجل الاستلام، جرّب تاني');
      return;
    }
    this.rows.set(this.rows().map((r) => (r.id === o.id ? { ...r, status: 'confirmed' } : r)));
    this.say('تم استلام الطلب ✓');
  }

  say(m: string) {
    this.flash.set(m);
    setTimeout(() => this.flash.set(''), 2200);
  }

  pay(p: string): string {
    return p === 'cod' ? 'كاش عند التسليم' : p === 'vodafone' ? 'فودافون كاش' : 'إنستاباي';
  }

  time(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const ap = d.getHours() < 12 ? 'ص' : 'م';
    return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${ap}`;
  }

  async out() {
    await this.auth.logout();
    this.router.navigateByUrl('/cashier/login');
  }
}
