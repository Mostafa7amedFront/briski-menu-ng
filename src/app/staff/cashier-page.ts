import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { supabase } from '../core/supabase';
import { egp, n } from '../core/format';
import { AdminAuth } from '../admin/admin-auth';
import { Push } from '../core/push';

type Row = {
  id: string;
  order_no: string;
  customer_name: string;
  phone: string;
  address: string;
  total: number;
  payment_method: string;
  status: string;
  receipt_url?: string | null;
  lat?: number | null;
  lng?: number | null;
  created_at: string;
};

/**
 * شاشة الكاشير: صفحة مستقلة تمامًا (مش جوه اللوحة ولا الموقع).
 * ليها هيدرها وشكلها، وبس اللي محتاجاه: الطلبات الجاية وتأكيد استلامها.
 */
@Component({
  selector: 'app-cashier-page',
  template: `
    <div class="cs2">
      <header class="cs2-head">
        <div class="cs2-brand">
          <img src="img/logo.jpg" alt="بريسكي" />
          <span class="cs2-role">كاشير</span>
        </div>
        <div class="cs2-me">
          <b>{{ name() || 'الكاشير' }}</b>
          <span class="cs2-live" [class.on]="live()">{{ live() ? 'متصل' : 'بيحاول يتصل' }}</span>
        </div>
        <button type="button" class="cs2-out" (click)="out()">خروج</button>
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
          <span>إجمالي الطلبات الجاية</span>
          <b>{{ price(totalToday()) }}</b>
        </div>
      </div>

      @if (flash()) {
        <div class="cs2-flash">{{ flash() }}</div>
      }

      <div class="cs2-wrap">
        @if (payStation && pending().length) {
          <h2 class="cs2-title">مستنية تأكيد الدفع</h2>
          @for (o of pending(); track o.id) {
            <article class="cs2-card pay">
              <div class="cs2-card-top">
                <b dir="ltr">#{{ o.order_no }}</b>
                <span class="cs2-time">{{ time(o.created_at) }}</span>
              </div>

              <div class="cs2-cust">
                <b>{{ o.customer_name }}</b>
                <a dir="ltr" [href]="'tel:' + o.phone">{{ o.phone }}</a>
              </div>

              <p class="cs2-addr">{{ o.address }}</p>

              <div class="cs2-foot">
                <span class="cs2-pay">{{ pay(o.payment_method) }}</span>
                <b class="cs2-total">{{ price(o.total) }}</b>
              </div>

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
            </article>
          }
        }

        <h2 class="cs2-title">الطلبات الجاية</h2>

        @for (o of waiting(); track o.id) {
          <article class="cv-card cash" data-s="new">
            <div class="cv-top">
              <span class="cv-chip" data-s="new"><i aria-hidden="true"></i>جديد</span>
              <span class="cv-no" dir="ltr">#{{ o.order_no }}</span>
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
              <span class="cv-pay">{{ pay(o.payment_method) }}</span>
              <span class="cs2-time">{{ time(o.created_at) }}</span>
            </div>

            <div class="cs2-acts">
              @if (o.lat && o.lng) {
                <a
                  class="cs2-btn ghost"
                  [href]="'https://www.google.com/maps/search/?api=1&query=' + o.lat + ',' + o.lng"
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
          </article>
        }

        @if (taken().length) {
          <h2 class="cs2-title">استلمتها دلوقتي</h2>
          @for (o of taken(); track o.id) {
            <article class="cs2-card ok">
              <div class="cs2-card-top">
                <b dir="ltr">#{{ o.order_no }}</b>
                <span class="cs2-time">{{ time(o.created_at) }}</span>
              </div>
              <div class="cs2-cust">
                <b>{{ o.customer_name }}</b>
              </div>
              <p class="cs2-addr">{{ o.address }}</p>
              <div class="cs2-foot">
                <span class="cs2-ok">تم استلام الطلب ✓</span>
                <b class="cs2-total">{{ price(o.total) }}</b>
              </div>
            </article>
          }
        }

        @if (!waiting().length) {
          <div class="cs2-empty">
            <b>مفيش طلبات جاية دلوقتي</b>
            <span>أول ما يوصل طلب هيظهر هنا على طول، ومن غير ما تعمل تحديث.</span>
          </div>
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
  readonly live = signal(false);
  price = egp;
  num = n;

  private timer: ReturnType<typeof setInterval> | null = null;
  private chan: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;

  readonly pending = computed(() => this.rows().filter((r) => r.status === 'pending_payment'));
  readonly waiting = computed(() => this.rows().filter((r) => r.status === 'new'));
  readonly taken = computed(() => this.rows().filter((r) => r.status === 'confirmed'));

  constructor() {
    void this.boot();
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
        'id,order_no,customer_name,phone,address,total,payment_method,status,receipt_url,lat,lng,created_at',
      )
      .in('status', ['pending_payment', 'new', 'confirmed'])
      .order('created_at', { ascending: true })
      .limit(40);
    this.rows.set((data ?? []) as Row[]);
    void this.loadShots();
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

  doneToday(): number {
    const d = new Date().toISOString().slice(0, 10);
    return this.rows().filter((r) => r.status === 'confirmed' && r.created_at.slice(0, 10) === d)
      .length;
  }

  totalToday(): number {
    return this.waiting().reduce((t, r) => t + Number(r.total || 0), 0);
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
    this.router.navigateByUrl('/admin/login');
  }
}
