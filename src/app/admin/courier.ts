import { bounceToLogin, hasStoredSession, isAuthDead, stillSignedIn } from '../core/session';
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
import { ActivatedRoute, Router } from '@angular/router';
import { supabase } from '../core/supabase';
import { egp, n } from '../core/format';
import { waHref } from '../core/phone';
import { AdminAuth } from './admin-auth';
import { Push } from '../core/push';
import { Money } from '../ui/money';

type Job = {
  id: string;
  order_no: string;
  customer_name: string;
  phone: string;
  address: string;
  notes?: string | null;
  items: { name: string; q: number; price: number }[];
  total: number;
  payment_method: string;
  receipt_url?: string | null;
  status: string;
  created_at: string;
  delivered_at?: string | null;
  lat?: number | null;
  lng?: number | null;
};

/** خطوات الطلب بالترتيب اللي الدليفري بيمشي فيه */
const STEPS = [
  { id: 'confirmed', t: 'استلمت' },
  { id: 'on_the_way', t: 'في الطريق' },
  { id: 'done', t: 'تم التسليم' },
];

/**
 * شاشة الدليفري: تخطيط مستقل تمامًا (مش الموقع ولا اللوحة).
 * كارت لكل طلب، وبالضغط عليه بيفتح شيت تفاصيل فيه الخريطة والعميل
 * وخطوات الحالة بمؤشر بيتحرك مع كل خطوة.
 */
@Component({
  selector: 'app-courier',
  imports: [Money],
  template: `
    <div class="drv">
      <header class="drv-head">
        <div class="drv-brand">
          <img src="img/logo.jpg" alt="بريسكي" />
          <span class="drv-role">دليفري</span>
        </div>
        <button class="role-av" type="button" (click)="menu.set(!menu())" [attr.aria-expanded]="menu()" aria-label="حسابي">
          {{ initial() }}
        </button>
        @if (menu()) {
          <div class="adm-menu-scrim" (click)="menu.set(false)"></div>
          <div class="adm-menu role-menu" role="menu">
            <div class="adm-menu-me">
              <b>{{ who() || 'الدليفري' }}</b>
              <em dir="ltr">{{ email() || phoneMe() || '—' }}</em>
            </div>
            <a class="adm-menu-i" routerLink="/courier/profile" (click)="menu.set(false)">حسابي</a>
            <a class="adm-menu-i" href="/" target="_blank" rel="noopener" (click)="menu.set(false)">الموقع</a>
            <button class="adm-menu-i out" type="button" (click)="menu.set(false); out()">خروج</button>
          </div>
        }
      </header>

      <div class="drv-nums">
        <div class="drv-num">
          <span>معاك</span><b><app-money [v]="cashToday()" /></b>
        </div>
        <div class="drv-num">
          <span>سلّمت النهاردة</span><b>{{ n(doneToday()) }}</b>
        </div>
        <div class="drv-num">
          <span>كاش محصّل</span><b><app-money [v]="cashToday()" /></b>
        </div>
      </div>

      <div class="drv-bar">
        <div class="drv-search">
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
          @for (t of tabs; track t.id) {
            <button
              type="button"
              class="cv-tab"
              [class.on]="tab() === t.id"
              (click)="tab.set(t.id)"
            >
              {{ t.t }} <span>{{ n(counts()[t.id] || 0) }}</span>
            </button>
          }
        </div>
      </div>

      @for (o of list(); track o.id) {
        <button type="button" class="cv-card" [attr.data-s]="o.status" (click)="open(o)">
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

          <!-- هو فين في الطلب: خط كامل والأسماء تحت النقط -->
          <div class="cv-steps">
            <div class="cv-grid">
              @for (s of steps; track s.id; let k = $index) {
                <span
                  class="cv-step"
                  [class.on]="k < stepOf(o.status)"
                  [class.cur]="k === stepOf(o.status) - 1"
                  [class.link]="k + 1 < stepOf(o.status)"
                >
                  <i class="cv-dot">
                    @if (k < stepOf(o.status)) {
                      <svg
                        viewBox="0 0 24 24"
                        width="9"
                        height="9"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="4.2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    } @else {
                      {{ num(k + 1) }}
                    }
                  </i>
                  <em>{{ s.t }}</em>
                </span>
              }
            </div>
          </div>

          <div class="cv-foot">
            <span class="cv-pay" [attr.data-p]="o.payment_method">{{ pay(o.payment_method) }}</span>
            <span class="cv-open">
              التفاصيل والموقع
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                width="15"
                height="15"
              >
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </span>
          </div>
        </button>
      }

      @if (!list().length) {
        <div class="drv-empty">
          <b>{{ tab() === 'all' ? 'مفيش طلبات مسندة لك' : 'مفيش طلبات في القسم ده' }}</b>
          <span>أول ما الأدمن يسندلك طلب هيظهر هنا، وهيوصلك إشعار على الموبايل.</span>
        </div>
      }
    </div>

    <!-- شيت تفاصيل الطلب -->
    @if (sel(); as o) {
      <div class="sh-back" (click)="close()"></div>
      <section class="sh" role="dialog" aria-modal="true" [attr.aria-label]="'طلب ' + o.order_no">
        <div class="sh-grab"></div>

        <header class="sh-top">
          <div>
            <b class="ord-no" dir="ltr">#{{ o.order_no }}</b>
            <span class="drv-chip" [attr.data-s]="o.status">{{ label(o.status) }}</span>
          </div>
          <button type="button" class="sh-x" (click)="close()" aria-label="قفل">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              width="18"
              height="18"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div class="sh-body">
          <div class="sh-cust">
            <div class="sh-cust-main">
              <b>{{ o.customer_name }}</b>
              <a dir="ltr" [href]="'tel:' + o.phone">{{ o.phone }}</a>
            </div>
            <p class="sh-addr">{{ o.address }}</p>
            @if (o.notes) {
              <p class="sh-note">ملاحظات: {{ o.notes }}</p>
            }
          </div>

          <div class="sh-contact three">
            <a class="sh-map-open cell" [href]="maps(o)" target="_blank" rel="noopener">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z" />
                <circle cx="12" cy="10" r="2.6" />
              </svg>
              عرض في الخريطة
            </a>
            <a class="sh-call" [href]="'tel:' + o.phone">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.9"
                stroke-linecap="round"
                stroke-linejoin="round"
                width="18"
                height="18"
              >
                <path
                  d="M6.6 3.5h2.2l1.5 3.7-1.9 1.4a12.3 12.3 0 0 0 5.5 5.5l1.4-1.9 3.7 1.5v2.2a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z"
                />
              </svg>
              اتصال
            </a>
            <a class="sh-wa" [href]="wa(o.phone)" target="_blank" rel="noopener">
              <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
                <path
                  d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.16 8.16 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Z"
                />
              </svg>
              واتساب
            </a>
          </div>

          <!-- أصناف الطلب: كل صنف بسعره، والمجموع والتوصيل والإجمالي تحته -->
          <div class="sh-bill">
            <b class="sh-bill-h">أصناف الطلب</b>
            @for (l of o.items; track $index) {
              <div class="sh-bill-row">
                <span class="sh-bill-n"><i>{{ num(l.q) }}×</i> {{ l.name }}</span>
                <span class="sh-bill-p"><app-money [v]="l.q * l.price" /></span>
              </div>
            }
            <div class="sh-bill-sep"></div>
            <div class="sh-bill-row sub">
              <span>المجموع</span>
              <span><app-money [v]="subtotal(o)" /></span>
            </div>
            <div class="sh-bill-row sub">
              <span>التوصيل</span>
              <span><app-money [v]="deliveryFee(o)" /></span>
            </div>
            <div class="sh-bill-row grand">
              <span>الإجمالي</span>
              <span><app-money [v]="o.total" /></span>
            </div>
          </div>

        </div>

        <div class="sh-foot">
          @if (o.receipt_url) {
            <a class="cs2-shot sh-shot" [href]="shot(o)" target="_blank" rel="noopener">
              @if (shot(o)) {
                <img [src]="shot(o)" alt="إيصال التحويل" />
              }
              <em>إيصال التحويل — افتحه بحجمه</em>
            </a>
          }
          <div class="sh-total">
            <span>{{ pay(o.payment_method) }}</span>
            <b><app-money [v]="o.total" /></b>
          </div>

          <!-- حالة الطلب: اسم العميل + الخطوات + الشكل اللي بيمشي -->
          <div class="stp2" [style.--p]="progress(o.status)">
            <div class="stp2-head">
              <div class="stp2-who">
                <i>العميل</i>
                <b>{{ o.customer_name }}</b>
              </div>
              <span class="stp2-now">{{ stepName(o.status) }}</span>
            </div>

            <div class="stp2-grid" [style.--p2]="pos(o.status)">
              <span class="stp2-walk" aria-hidden="true">
                <!-- دليفري شايل شنطة: فيكتور نضيف بخطوات بتمشي -->
                <svg viewBox="0 0 34 38" width="30" height="34" fill="none">
                  <g class="wl-bob">
                    <!-- الرجلين -->
                    <g class="wl-leg-a">
                      <path d="M15.4 25.6 13.6 34" stroke="#2a1a14" stroke-width="4" stroke-linecap="round" />
                      <path d="M12.4 34.4h4" stroke="#2a1a14" stroke-width="3.4" stroke-linecap="round" />
                    </g>
                    <g class="wl-leg-b">
                      <path d="M18.2 25.6 20.4 34" stroke="#2a1a14" stroke-width="4" stroke-linecap="round" />
                      <path d="M19 34.4h4" stroke="#2a1a14" stroke-width="3.4" stroke-linecap="round" />
                    </g>
                    <!-- الجسم -->
                    <rect x="12" y="12.6" width="9.6" height="13.4" rx="4.4" fill="#fff" stroke="#e8d8c2" stroke-width="1.1" />
                    <rect x="13.2" y="17.4" width="7.2" height="8.4" rx="2.6" fill="#630716" />
                    <!-- الذراع الخلفي -->
                    <g class="wl-arm">
                      <path d="M13.2 15.4 10.8 20.6" stroke="#f6d0a0" stroke-width="3.1" stroke-linecap="round" />
                    </g>
                    <!-- الراس والكاب -->
                    <circle cx="16.8" cy="8.2" r="4.3" fill="#f6d0a0" />
                    <path d="M12.5 7.4a4.3 4.3 0 0 1 8.6 0Z" fill="#630716" />
                    <path d="M20.9 6.4h2.6" stroke="#630716" stroke-width="1.8" stroke-linecap="round" />
                    <!-- الشنطة في الإيد -->
                    <path d="M23.6 15.4 25.4 19.6" stroke="#f6d0a0" stroke-width="3.1" stroke-linecap="round" />
                    <rect x="23.4" y="19" width="8.6" height="10" rx="2.4" fill="#fbf4e8" stroke="#630716" stroke-width="1.2" />
                    <path d="M23.4 22.2h8.6" stroke="#630716" stroke-width="2.6" stroke-linecap="round" />
                    <path d="M25.9 19v-1.6a1.8 1.8 0 0 1 3.6 0V19" stroke="#630716" stroke-width="1.5" stroke-linecap="round" />
                  </g>
                </svg>
              </span>
              @for (s of steps; track s.id; let k = $index) {
                <div
                  class="stp2-step"
                  [class.on]="k < stepOf(o.status)"
                  [class.cur]="k === stepOf(o.status) - 1"
                  [class.link]="k + 1 < stepOf(o.status)"
                >
                  <span class="stp2-dot">
                    @if (k < stepOf(o.status)) {
                      <svg
                        viewBox="0 0 24 24"
                        width="13"
                        height="13"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="3.6"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    } @else {
                      {{ num(k + 1) }}
                    }
                  </span>
                  <b>{{ s.t }}</b>
                </div>
              }
            </div>
          </div>

          @if (o.status !== 'done' && o.status !== 'canceled') {
            <button type="button" class="sh-next" [disabled]="busy() === o.id" (click)="advance(o)">
              {{ busy() === o.id ? 'بيتحفظ…' : nextLabel(o.status) }}
            </button>
          } @else if (o.status === 'done') {
            <p class="sh-done">الطلب اتسلّم ✓</p>
          }
        </div>
      </section>
    }

    @if (toast()) {
      <div class="sh-toast" role="status">{{ toast() }}</div>
    }
  `,
})
export class CourierPage implements OnDestroy {
  private readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly push = inject(Push);

  readonly jobs = signal<Job[]>([]);
  readonly q = signal('');
  readonly who = signal('');
  readonly menu = signal(false);
  readonly email = this.auth.email;
  readonly initial = computed(() => (this.who() || 'د').trim().charAt(0).toUpperCase());
  readonly phoneMe = signal('');
  readonly tab = signal('all');
  readonly sel = signal<Job | null>(null);
  readonly busy = signal<string | null>(null);
  readonly toast = signal('');

  price = egp;
  num = n;
  n = n;
  wa = waHref;
  readonly steps = STEPS;
  readonly tabs = [
    { id: 'all', t: 'الكل' },
    { id: 'new', t: 'جديد' },
    { id: 'on_the_way', t: 'في الطريق' },
    { id: 'done', t: 'تم التسليم' },
  ];

  private timer: ReturnType<typeof setInterval> | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;


  constructor() {
    void this.boot();
  }

  ngOnDestroy() {
    if (this.timer) clearInterval(this.timer);
    if (this.toastTimer) clearTimeout(this.toastTimer);
  }

  private async boot() {
    await this.load();
    void this.push.init('courier');
    // إشعار بيوصل ومعاه رقم الطلب: نفتح الشيت على طول
    const wanted = this.route.snapshot.queryParamMap.get('order');
    if (wanted) {
      const hit = this.jobs().find((j) => j.id === wanted || j.order_no === wanted);
      if (hit) this.sel.set(hit);
    }
    this.timer = setInterval(() => void this.load(), 30000);
  }

  async load(): Promise<void> {
    if (!supabase) return;
    // كل دليفري بيشوف الطلبات المسندة له هو بس
    const me = await supabase.from('couriers').select('id,phone').maybeSingle();
    const myId = (me.data?.id as string) ?? '';
    if (me.data?.phone) this.phoneMe.set(me.data.phone as string);
    if (!this.who()) {
      this.who.set(await this.auth.displayName());
    }
    if (!myId) {
      this.jobs.set([]);
      return;
    }
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('courier_id', myId)
      .order('created_at', { ascending: false })
      .limit(80);
    if (isAuthDead(error)) {
      if (await stillSignedIn(supabase)) {
        await this.load();
        return;
      }
      if (hasStoredSession()) bounceToLogin('/courier/login');
      return;
    }
    this.jobs.set((data ?? []) as Job[]);
    void this.loadShots();
    // لو الشيت مفتوح، بنحدّث بياناته من القايمة الجديدة
    const open = this.sel();
    if (open) {
      const fresh = (data ?? []).find((j) => (j as Job).id === open.id) as Job | undefined;
      if (fresh) this.sel.set(fresh);
    }
  }

  readonly active = computed(() =>
    this.jobs().filter((o) => o.status !== 'done' && o.status !== 'canceled'),
  );

  list(): Job[] {
    const t = this.q().trim().replace(/^#/, '').toLowerCase();
    const tab = this.tab();
    return this.jobs().filter((o) => {
      const okTab =
        tab === 'all'
          ? true
          : tab === 'done'
            ? o.status === 'done'
            : tab === 'on_the_way'
              ? o.status === 'on_the_way'
              : o.status === 'new' || o.status === 'confirmed' || o.status === 'preparing';
      const okQ = !t || o.order_no.toLowerCase().includes(t);
      return okTab && okQ;
    });
  }

  readonly counts = computed<Record<string, number>>(() => {
    const q = this.q().trim().replace(/^#/, '').toLowerCase();
    const out: Record<string, number> = { all: 0, new: 0, on_the_way: 0, done: 0 };
    for (const o of this.jobs()) {
      if (q && !o.order_no.toLowerCase().includes(q)) continue;
      out['all']++;
      if (o.status === 'done') out['done']++;
      else if (o.status === 'on_the_way') out['on_the_way']++;
      else out['new']++;
    }
    return out;
  });

  /** اتسلّم النهاردة: بنحسب يوم التسليم نفسه، مش يوم إنشاء الطلب */
  doneToday(): number {
    const d = new Date().toISOString().slice(0, 10);
    return this.jobs().filter((o) => o.status === 'done' && this.doneDay(o) === d).length;
  }

  /** يوم التسليم (وبدون تاريخ تسليم، بنرجع لتاريخ الإنشاء) */
  private doneDay(o: Job): string {
    const at = (o as Job & { delivered_at?: string | null }).delivered_at || o.created_at || '';
    return String(at).slice(0, 10);
  }

  /** الكاش اللي اتحصّل النهاردة: طلبات كاش اتسلّمت النهاردة (بتاريخ التسليم) */
  cashToday(): number {
    const d = new Date().toISOString().slice(0, 10);
    return this.jobs()
      .filter(
        (o) =>
          o.status === 'done' && this.isCash(o.payment_method) && this.doneDay(o) === d,
      )
      .reduce((t, o) => t + Number(o.total || 0), 0);
  }

  /** الدفع كاش بيتكتب بأكتر من شكل (cod / cash / كاش) */
  private isCash(m: string): boolean {
    const v = String(m || '').toLowerCase();
    return v === 'cod' || v === 'cash' || v.includes('كاش') || v.includes('استلام');
  }

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  /** رقم الخطوة اللي وصلها الطلب: 0 = لسه، 1 استلمت، 2 في الطريق، 3 تم */
  stepOf(status: string): number {
    if (status === 'done') return 3;
    if (status === 'on_the_way') return 2;
    if (status === 'confirmed' || status === 'preparing') return 1;
    return 0;
  }

  /** اسم الحالة اللي الطلب واقف عليها دلوقتي */
  stepName(status: string): string {
    const i = this.stepOf(status);
    if (i <= 0) return 'طلب جديد';
    return this.steps[Math.min(i, 3) - 1].t;
  }

  /** صور إيصالات الإنستاباي/فودافون — نفس طريقة الكاشير والأدمن */
  readonly shots = signal<Record<string, string>>({});

  private async loadShots() {
    if (!supabase) return;
    const have = this.shots();
    const todo = this.jobs().filter((j) => j.receipt_url && !have[j.id]);
    if (!todo.length) return;
    const next = { ...have };
    for (const j of todo) {
      const { data } = await supabase.storage
        .from('receipts')
        .createSignedUrl(j.receipt_url as string, 900);
      if (data?.signedUrl) next[j.id] = data.signedUrl;
    }
    this.shots.set(next);
  }

  shot(o: Job): string {
    return this.shots()[o.id] ?? '';
  }

  /** مجموع الأصناف قبل التوصيل */
  subtotal(o: Job): number {
    return (o.items ?? []).reduce((s, l) => s + Number(l.q || 0) * Number(l.price || 0), 0);
  }

  /** فرق التوصيل = الإجمالي − مجموع الأصناف */
  deliveryFee(o: Job): number {
    return Math.max(0, Math.round(Number(o.total || 0) - this.subtotal(o)));
  }

  /** مكان الشكل على الخط: 0 عند أول نقطة و1 عند آخرها (نقط الخطوات مش أطراف الكارت) */
  pos(status: string): number {
    const i = Math.max(1, Math.min(3, this.stepOf(status)));
    return (i - 1) / 2;
  }

  progress(status: string): number {
    return Math.max(0, Math.min(1, (this.stepOf(status) - 1) / 2));
  }

  nextStatus(status: string): string | null {
    const map: Record<string, string> = {
      new: 'confirmed',
      confirmed: 'on_the_way',
      preparing: 'on_the_way',
      on_the_way: 'done',
    };
    return map[status] ?? null;
  }

  nextLabel(status: string): string {
    const s = this.nextStatus(status);
    return s === 'confirmed'
      ? 'استلمت الطلب'
      : s === 'on_the_way'
        ? 'بدأت المشوار — في الطريق'
        : 'تم التسليم';
  }

  open(o: Job) {
    this.sel.set(o);
    document.body.classList.add('sh-open');
  }

  close() {
    this.sel.set(null);
    document.body.classList.remove('sh-open');
  }

  async advance(o: Job) {
    const next = this.nextStatus(o.status);
    if (!next || !supabase || this.busy()) return;
    this.busy.set(o.id);
    const { data, error } = await supabase.rpc('courier_set_status', {
      p_order: o.id,
      p_status: next,
    });
    this.busy.set(null);
    if (error || data === false) {
      this.say('مقدرناش نغيّر الحالة، جرّب تاني');
      return;
    }
    this.jobs.set(this.jobs().map((j) => (j.id === o.id ? { ...j, status: next } : j)));
    this.sel.set({ ...o, status: next });
    this.say(next === 'done' ? 'تم تغيير الحالة — تم التسليم ✓' : 'تم تغيير الحالة');
  }

  say(m: string) {
    this.toast.set(m);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(''), 2600);
  }

  label(s: string): string {
    const m: Record<string, string> = {
      new: 'جديد',
      confirmed: 'استلمت',
      preparing: 'استلمت',
      on_the_way: 'في الطريق',
      done: 'تم التسليم',
      canceled: 'ملغي',
    };
    return m[s] ?? s;
  }

  pay(p: string): string {
    return p === 'cod' ? 'كاش عند التسليم' : p === 'vodafone' ? 'فودافون كاش' : 'إنستاباي';
  }

  maps(o: Job): string {
    if (o.lat && o.lng) {
      return `https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address)}`;
  }

  async out() {
    await this.auth.logout();
    this.router.navigateByUrl('/courier/login');
  }
}
