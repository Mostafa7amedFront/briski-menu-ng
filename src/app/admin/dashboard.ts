import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminData } from './admin-data';
import { AdminConfig } from './admin-config';
import { AdminAuth } from './admin-auth';
import { Skeleton } from '../ui/skeleton';
import { Money } from '../ui/money';
import { arDate, arWhen, egp, n } from '../core/format';

type Card = {
  key: string;
  icon: string;
  tone: 'mint' | 'rose' | 'sand';
  title: string;
  sub: string;
  value: string;
  money?: boolean;
  lines?: { label: string; value: string }[];
  days: number[];
};

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, Skeleton, Money],
  template: `
    <div class="adm-page">
      <section class="x-hero">
        <div class="x-hero-waves"></div>
        <div class="x-hero-in">
          <p class="x-hero-hi">لوحة تحكم مطعمك</p>
          <h1>أهلاً بعودتك، {{ who() }}</h1>
          <p class="x-hero-sub">تابع أداء بريسكي وطلباتك ومبيعاتك من مكان واحد.</p>
        </div>
      </section>

      @if (data.error()) { <div class="adm-err">{{ data.error() }}</div> }

      @if (data.loading() && !data.orders().length) {
        <div class="x-grid">
          @for (i of [1, 2, 3, 4]; track i) {
            <app-skeleton kind="stat" />
          }
        </div>
      } @else {
        <div class="x-grid">
          @for (c of cards(); track c.key) {
            <article class="x-card x-statcard">
              <div class="x-sc-top">
                <div class="x-card-txt">
                  <b class="x-card-t">{{ c.title }}</b>
                  <span class="x-card-s">{{ c.sub }}</span>
                </div>
                <div class="x-ic" [attr.data-tone]="c.tone">
                  <img [src]="'img/icons/' + c.icon + '.svg'" [alt]="" />
                </div>
              </div>
              <div class="x-sc-bot">
                <b class="x-card-val">
                  @if (c.money) {
                    <app-money [v]="c.value" />
                  } @else {
                    {{ c.value }}
                  }
                </b>
                <div class="x-spark" aria-hidden="true">
                  @for (d of c.days; track $index) { <i [style.height.%]="d * 100"></i> }
                </div>
              </div>
              @if (c.lines?.length) {
                <div class="x-sc-lines">
                  @for (l of c.lines; track l.label) {
                    <span><i>{{ l.label }}</i> {{ l.value }}</span>
                  }
                </div>
              }
            </article>
          }
        </div>
      }

      <div class="x-card wide">
        <div class="x-card-h">
          <h2><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20V9M12 20V4M19 20v-7" /></svg>الطلبات آخر 7 أيام</h2>
          <a class="adm-btn" routerLink="/admin/orders">كل الطلبات</a>
        </div>
        @if (data.orders().length) {
          <div class="x-chart">
            @for (d of chart(); track d.day) {
              <div class="x-bar-w">
                <span class="x-bar-v">{{ n(d.count) }}</span>
                <div class="x-bar" [style.height.%]="d.h"></div>
                <span class="x-bar-d">{{ d.label }}</span>
              </div>
            }
          </div>
        } @else {
          <p class="adm-muted">لسه مفيش طلبات. أول ما أول طلب يدخل، الرسم البياني هيبدأ يتحرك.</p>
        }
      </div>

      <div class="x-card wide">
        <div class="x-card-h">
          <h2><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l4 2" /></svg>آخر الطلبات</h2>
          <a class="adm-btn" routerLink="/admin/orders">الكل</a>
        </div>
        @for (o of recent(); track o.id) {
          <a class="x-recent" routerLink="/admin/orders">
            <div class="x-r-main">
              <b class="x-r-no" dir="ltr">#{{ o.order_no }}</b>
              <span class="adm-muted">{{ o.customer_name }} · {{ arDate(o.created_at) }}</span>
            </div>
            <div class="x-recent-e">
              <span class="x-pill" [attr.data-s]="o.status">{{ status(o.status) }}</span>
              <b>{{ price(o.total) }}</b>
            </div>
          </a>
        }
        @if (!recent().length) {
          <p class="adm-muted">مفيش طلبات لسه.</p>
        }
      </div>
    </div>
  `,
})
export class AdminDashboard {
  readonly data = inject(AdminData);
  readonly cfg = inject(AdminConfig);
  private readonly auth = inject(AdminAuth);
  price = egp;
  arWhen = arWhen;
  arDate = arDate;
  n = n;

  /** اسم المتجر من إعدادات المطعم — مش اسم حساب الدخول الشخصي */
  readonly who = computed(() => this.cfg.settings()?.name || 'بريسكي');

  private readonly live = computed(() => this.data.orders().filter((o) => o.status !== 'canceled'));

  /** آخر 7 أيام: قيم يومية لمؤشر معيّن، مقسومة على أعلى قيمة عشان شريط البطاقة. */
  private daily(pick: (o: any) => number): number[] {
    const out: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const next = d.getTime() + 86400000;
      const rows = this.data.orders().filter((o) => {
        const t = new Date(o.created_at).getTime();
        return t >= d.getTime() && t < next && o.status !== 'canceled';
      });
      out.push(rows.reduce((s, o) => s + pick(o), 0));
    }
    const max = Math.max(1, ...out);
    return out.map((v) => v / max);
  }

  readonly cards = computed<Card[]>(() => {
    const live = this.live();
    const all = this.data.orders();
    const revenue = live.reduce((s, o) => s + Number(o.total || 0), 0);
    const units = live.reduce((s, o) => s + (o.items ?? []).reduce((x: number, l: any) => x + Number(l.q || 0), 0), 0);
    const discounts = live.reduce((s, o) => s + Number(o.discount || 0), 0);
    const cash = live.filter((o) => o.payment_method === 'cod' && o.status === 'done').reduce((s, o) => s + Number(o.total || 0), 0);
    const awaiting = live.filter((o) => o.payment_method !== 'cod' && !o.receipt_url);
    const pending = awaiting.reduce((s, o) => s + Number(o.total || 0), 0);
    // كل طلبات التحويل من النوع ده، مش بس اللي مستنية إيصال - وإلا الطلب اللي اتأكد
    // أو اتسلّم يختفي من الخانة وتبان صفر رغم إنه مدفوع بالطريقة دي
    const byKind = (k: string) =>
      live.filter((o) => o.payment_method === k).reduce((s, o) => s + Number(o.total || 0), 0);
    const customers = new Set(live.map((o) => (o.phone || '').replace(/\D/g, ''))).size;
    const today = all.filter((o) => new Date(o.created_at).getTime() >= new Date().setHours(0, 0, 0, 0)).length;

    return [
      { key: 'orders', icon: 'orders', tone: 'sand', sub: 'خلال الفترة المحددة', title: 'إجمالي الطلبات', value: n(all.length), days: this.daily(() => 1) },
      { key: 'revenue', icon: 'revenue', tone: 'rose', sub: 'بدون الطلبات الملغية', title: 'إجمالي المبيعات', value: n(revenue), money: true, days: this.daily((o) => Number(o.total || 0)) },
      { key: 'today', icon: 'calendar', tone: 'mint', sub: 'من أول اليوم', title: 'طلبات النهاردة', value: n(today), days: this.daily(() => 1) },
      { key: 'avg', icon: 'avg', tone: 'rose', sub: 'لكل طلب عليه مبيعات', title: 'متوسط الطلب', value: n(live.length ? Math.round(revenue / live.length) : 0), money: true, days: this.daily((o) => Number(o.total || 0)) },
      { key: 'cash', icon: 'cash', tone: 'mint', sub: 'كاش اتدفع فعليًا', title: 'المبلغ المحصّل', value: n(cash), money: true, days: this.daily((o) => (o.payment_method === 'cod' ? Number(o.total || 0) : 0)) },
      { key: 'instapay', icon: 'instapay', tone: 'mint', sub: 'إجمالي التحويلات', title: 'إنستاباي', value: n(byKind('instapay')), money: true, days: this.daily((o) => (o.payment_method === 'instapay' ? Number(o.total || 0) : 0)) },
      { key: 'vodafone', icon: 'vodafone', tone: 'sand', sub: 'إجمالي التحويلات', title: 'فودافون كاش', value: n(byKind('vodafone')), money: true, days: this.daily((o) => (o.payment_method === 'vodafone' ? Number(o.total || 0) : 0)) },
      { key: 'units', icon: 'units', tone: 'mint', sub: 'عدد الأصناف', title: 'الوحدات المباعة', value: n(units), days: this.daily((o) => (o.items ?? []).reduce((x: number, l: any) => x + Number(l.q || 0), 0)) },
      { key: 'discount', icon: 'discount', tone: 'rose', sub: 'كوبونات وخصومات', title: 'إجمالي الخصومات', value: n(discounts), money: true, days: this.daily((o) => Number(o.discount || 0)) },
      { key: 'customers', icon: 'customers', tone: 'sand', sub: 'أرقام مختلفة', title: 'العملاء', value: n(customers), days: this.daily(() => 1) },
    ];
  });

  readonly recent = computed(() => this.data.orders().slice(0, 6));

  readonly chart = computed(() => {
    const days: { day: string; label: string; count: number; h: number }[] = [];
    const names = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const next = d.getTime() + 86400000;
      const count = this.data.orders().filter((o) => {
        const t = new Date(o.created_at).getTime();
        return t >= d.getTime() && t < next;
      }).length;
      days.push({ day: d.toISOString().slice(0, 10), label: names[d.getDay()], count, h: 0 });
    }
    const max = Math.max(1, ...days.map((d) => d.count));
    for (const d of days) d.h = Math.round((d.count / max) * 100);
    return days;
  });

  constructor() {
    this.data.ensure();
    this.cfg.load();
  }

  status(s: string) {
    return (
      { new: 'جديد', confirmed: 'مؤكد', preparing: 'بيتحضّر', on_the_way: 'في الطريق', done: 'تم التسليم', canceled: 'ملغي' } as Record<string, string>
    )[s] ?? s;
  }
}
