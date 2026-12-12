import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminData, AdminOrder } from './admin-data';
import { Store } from '../core/store';
import { Toast } from '../core/toast';
import { egp, n, pl } from '../core/format';
import { supabase } from '../core/supabase';

type Range = 'today' | 'week' | 'd30' | 'month' | 'custom';

type Method = { kind: string; label: string; icon: string; count: number; total: number; pct: number };

/** تقارير المبيعات: فترة، إجمالي، وتفصيل طرق الدفع. */
@Component({
  selector: 'app-admin-reports',
  imports: [FormsModule],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>التقارير</h1>
          <p class="adm-sub">{{ label() }}</p>
        </div>
        <button class="adm-btn primary" type="button" [disabled]="busy()" (click)="pdf()">
          {{ busy() ? 'بيجهّز…' : 'تحميل PDF' }}
        </button>
      </div>

      <div class="rep-ranges">
        @for (r of ranges; track r.id) {
          <button type="button" class="rep-pill" [class.on]="range() === r.id" (click)="setRange(r.id)">{{ r.t }}</button>
        }
      </div>

      @if (range() === 'custom') {
        <div class="rep-dates">
          <label class="ds-field"><span>من</span>
            <input type="date" class="ds-in" dir="ltr" [ngModel]="from()" (ngModelChange)="from.set($event); onDates()" />
          </label>
          <label class="ds-field"><span>إلى</span>
            <input type="date" class="ds-in" dir="ltr" [ngModel]="to()" (ngModelChange)="to.set($event); onDates()" />
          </label>
        </div>
      }

      @if (!rows().length) {
        <div class="rep-empty">
          <img src="img/icons/reports.svg" alt="" />
          <b>مفيش طلبات في الفترة دي</b>
          <span>{{ label() }} · مفيش أي طلب اتسجل فيها. جرّب فترة أوسع.</span>
        </div>
      } @else {
        <section class="rep-hero">
          <div class="rep-hero-l">
            <span>إجمالي اللي دخل</span>
            <b>{{ price(s().sales) }}</b>
            <em>{{ cnt(s().orders) }} في {{ label() }}</em>
          </div>
          <span class="rep-hero-ic"><img src="img/icons/revenue.svg" alt="" /></span>
        </section>

        <div class="rep-mini">
          <div class="rep-mini-c">
            <span>متوسط الطلب</span>
            <b>{{ price(s().avg) }}</b>
          </div>
          <div class="rep-mini-c">
            <span>رسوم التوصيل</span>
            <b>{{ price(s().delivery) }}</b>
          </div>
          <div class="rep-mini-c">
            <span>الخصومات</span>
            <b>{{ price(s().discount) }}</b>
          </div>
        </div>

        <section class="ds-card rep-pay">
          <div class="ds-card-h">
            <h2><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h18v10H3zM3 11h18" /></svg>طرق الدفع</h2>
            <span class="rep-pay-h">{{ price(s().sales) }}</span>
          </div>

          @for (m of methods(); track m.kind) {
            <div class="rep-mrow" [class.zero]="!m.count">
              <span class="rep-mic" [attr.data-k]="m.kind"><img [src]="'img/icons/' + m.icon + '.svg'" alt="" /></span>
              <div class="rep-mmain">
                <div class="rep-mtop">
                  <b>{{ m.label }}</b>
                  <span class="rep-mcnt">{{ cnt(m.count) }}</span>
                </div>
                <div class="rep-mbar"><i [style.width.%]="m.pct"></i></div>
              </div>
              <div class="rep-mamt">
                <b>{{ price(m.total) }}</b>
                <span>{{ num(m.pct) }}%</span>
              </div>
            </div>
          }

          <div class="rep-mtot">
            <span>الإجمالي</span>
            <b>{{ price(s().sales) }}</b>
          </div>

          @if (canceled()) {
            <p class="rep-note">{{ cnt(canceled()) }} ملغي مش داخل الحساب.</p>
          }
        </section>

        <section class="ds-card">
          <div class="ds-card-h">
            <h2><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20V9M12 20V4M19 20v-7" /></svg>طلبات الفترة</h2>
            <span class="rep-pay-h">{{ cnt(s().orders) }}</span>
          </div>
          @for (o of listRows(); track o.id) {
            <div class="rep-orow">
              <span class="rep-oic" [attr.data-k]="o.payment_method"><img [src]="'img/icons/' + icon(o.payment_method) + '.svg'" alt="" /></span>
              <span class="rep-omain">
                <b>{{ o.customer_name }}</b>
                <em dir="ltr">#{{ o.order_no }}</em>
                <span class="rep-osub">{{ when(o.created_at) }} · {{ pay(o) }}</span>
              </span>
              <span class="rep-oside">
                <b>{{ price(o.total) }}</b>
                <span class="lst-chip" [attr.data-s]="o.status">{{ statusLabel(o.status) }}</span>
              </span>
            </div>
          }

          <div class="pg">
            <span class="pg-info">صفحة {{ num(page()) }} من {{ num(pages()) }} · {{ num(total()) }} طلب</span>
            <label class="pg-size">
              <span>لكل صفحة</span>
              <select class="ds-in" [value]="size()" (change)="setSize(val($event))">
                <option value="20">20</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
            </label>
            <button type="button" class="pg-btn" [disabled]="page() <= 1" (click)="go(page() - 1)">السابق</button>
            <button type="button" class="pg-btn" [disabled]="page() >= pages()" (click)="go(page() + 1)">التالي</button>
          </div>
        </section>
      }
    </div>

    <!-- ورقة التقرير اللي بتتحول PDF -->
    <div id="rep-sheet" class="rep-sheet">
      <header class="rep-h">
        <img src="img/logo.jpg" alt="بريسكي" />
        <div>
          <b>تقرير المبيعات</b>
          <span>{{ label() }}</span>
        </div>
      </header>
      <div class="rep-stats">
        <div><span>إجمالي اللي دخل</span><b>{{ price(s().sales) }}</b></div>
        <div><span>عدد الطلبات</span><b>{{ num(s().orders) }}</b></div>
        <div><span>متوسط الطلب</span><b>{{ price(s().avg) }}</b></div>
        <div><span>رسوم التوصيل</span><b>{{ price(s().delivery) }}</b></div>
        <div><span>الخصومات</span><b>{{ price(s().discount) }}</b></div>
        <div><span>الصافي</span><b>{{ price(s().net) }}</b></div>
      </div>
      <div class="rep-money sheet">
        <div class="mh">طرق الدفع</div>
        @for (m of methods(); track m.kind) {
          <div class="mrow">
            <span>{{ m.label }} ({{ num(m.count) }})</span>
            <b>{{ price(m.total) }} · {{ num(m.pct) }}%</b>
          </div>
        }
        <div class="mrow tot"><span>الإجمالي</span><b>{{ price(s().sales) }}</b></div>
      </div>
      <table class="rep-t">
        <thead>
          <tr><th>التاريخ</th><th>رقم الطلب</th><th>العميل</th><th>الدفع</th><th>الإجمالي</th><th>الحالة</th></tr>
        </thead>
        <tbody>
          @for (o of rows(); track o.id) {
            <tr>
              <td>{{ when(o.created_at) }}</td>
              <td dir="ltr">#{{ o.order_no }}</td>
              <td>{{ o.customer_name }}</td>
              <td>{{ pay(o) }}</td>
              <td>{{ price(o.total) }}</td>
              <td>{{ statusLabel(o.status) }}</td>
            </tr>
          }
        </tbody>
      </table>
      <footer class="rep-f">بريسكي · تقرير متولّد من لوحة التحكم</footer>
    </div>
  `,
})
export class AdminReports {
  readonly data = inject(AdminData);
  private readonly store = inject(Store);
  private readonly toast = inject(Toast);
  price = egp;
  num = n;

  readonly ranges: { id: Range; t: string }[] = [
    { id: 'today', t: 'النهاردة' },
    { id: 'week', t: 'آخر 7 أيام' },
    { id: 'd30', t: 'آخر 30 يوم' },
    { id: 'month', t: 'الشهر ده' },
    { id: 'custom', t: 'من - إلى' },
  ];

  readonly range = signal<Range>('d30');
  readonly from = signal(this.iso(new Date()));
  readonly to = signal(this.iso(new Date()));
  readonly busy = signal(false);

  // ===== ترقيم من السيرفر: حجم الصفحة هو اللي بيحدد الاستعلام نفسه =====
  readonly size = signal(20);
  readonly page = signal(1);
  readonly total = signal(0);
  readonly listRows = signal<AdminOrder[]>([]);
  readonly periodRows = signal<AdminOrder[]>([]);
  readonly canceledCount = signal(0);
  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.size())));
  private seq = 0;

  constructor() {
    void this.data.ensure();
    void this.store.loadSettings();
    void this.load();
  }

  val(e: Event): string {
    return (e.target as HTMLSelectElement).value;
  }

  setSize(v: string) {
    const s = Number(v) || 20;
    if (s === this.size()) return;
    this.size.set(s);
    this.page.set(1);
    void this.load();
  }

  go(p: number) {
    const next = Math.min(Math.max(1, p), this.pages());
    if (next === this.page()) return;
    this.page.set(next);
    void this.load();
  }

  onDates() {
    this.page.set(1);
    void this.load();
  }

  /**
   * كل طلبات الفترة للإجماليات (بتتجاب على دفعات ١٠٠٠)، وصفحة واحدة للعرض
   * بحجم الصفحة المختار — الاستعلام نفسه هو اللي بيتحدد بحجم الصفحة.
   */
  async load(): Promise<void> {
    const sb: any = supabase;
    if (!sb) return;
    const [a, b] = this.bounds();
    const isoA = new Date(a).toISOString();
    const isoB = new Date(b).toISOString();
    const size = this.size();
    const page = Math.max(1, this.page());
    const seq = ++this.seq;

    const all: AdminOrder[] = [];
    for (let from = 0; from < 20000; from += 1000) {
      const { data, error } = await sb
        .from('orders')
        .select('*')
        .gte('created_at', isoA)
        .lt('created_at', isoB)
        .neq('status', 'canceled')
        .order('created_at', { ascending: false })
        .range(from, from + 999);
      if (error) break;
      const chunk = (data || []) as AdminOrder[];
      all.push(...chunk);
      if (chunk.length < 1000) break;
    }

    const p = await sb
      .from('orders')
      .select('*', { count: 'exact' })
      .gte('created_at', isoA)
      .lt('created_at', isoB)
      .neq('status', 'canceled')
      .order('created_at', { ascending: false })
      .range((page - 1) * size, page * size - 1);

    const c = await sb
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', isoA)
      .lt('created_at', isoB)
      .eq('status', 'canceled');

    if (seq !== this.seq) return;
    this.periodRows.set(all);
    this.listRows.set((p.data || []) as AdminOrder[]);
    this.total.set(typeof p.count === 'number' ? p.count : all.length);
    this.canceledCount.set(typeof c.count === 'number' ? c.count : 0);
  }

  private iso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  setRange(r: Range) {
    this.range.set(r);
    this.page.set(1);
    void this.load();
  }

  private readonly bounds = computed<[number, number]>(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(start.getTime() + 24 * 3600 * 1000);
    switch (this.range()) {
      case 'today':
        return [start.getTime(), end.getTime()];
      case 'week':
        return [start.getTime() - 6 * 24 * 3600 * 1000, end.getTime()];
      case 'd30':
        return [start.getTime() - 29 * 24 * 3600 * 1000, end.getTime()];
      case 'month':
        return [new Date(now.getFullYear(), now.getMonth(), 1).getTime(), end.getTime()];
      default: {
        const f = new Date(this.from() + 'T00:00:00').getTime();
        const t = new Date(this.to() + 'T00:00:00').getTime() + 24 * 3600 * 1000;
        return [isNaN(f) ? 0 : f, isNaN(t) ? Date.now() : t];
      }
    }
  });

  readonly label = computed(() => {
    const r = this.range();
    if (r === 'today') return 'النهاردة';
    if (r === 'week') return 'آخر 7 أيام';
    if (r === 'd30') return 'آخر 30 يوم';
    if (r === 'month') return 'الشهر ده';
    return `من ${this.from()} لـ ${this.to()}`;
  });

  /** كل طلبات الفترة اللي جاية من السيرفر، من غير الملغي — عليها الإجماليات. */
  readonly rows = computed<AdminOrder[]>(() => this.periodRows());

  /** عدد الطلبات الملغية في الفترة (برّه الحساب) — عدّ من السيرفر. */
  readonly canceled = computed(() => this.canceledCount());

  readonly s = computed(() => {
    const rows = this.rows();
    const sales = rows.reduce((t, o) => t + Number(o.total || 0), 0);
    const delivery = rows.reduce((t, o) => t + Number(o.delivery_fee || 0), 0);
    const discount = rows.reduce((t, o) => t + Number(o.discount || 0), 0);
    const orders = rows.length;
    const net = sales - delivery - discount;
    const avg = orders ? sales / orders : 0;
    return { orders, sales, delivery, discount, net, avg };
  });

  /** تفصيل طرق الدفع: عدد، مبلغ، ونسبة من الإجمالي. */
  readonly methods = computed<Method[]>(() => {
    const rows = this.rows();
    const total = this.s().sales;
    const base: { kind: string; label: string; icon: string }[] = [
      { kind: 'cod', label: 'الدفع عند الاستلام', icon: 'cash' },
      { kind: 'vodafone', label: 'فودافون كاش', icon: 'vodafone' },
      { kind: 'instapay', label: 'إنستاباي', icon: 'instapay' },
    ];
    for (const o of rows) {
      const k = o.payment_method;
      if (k && !base.some((b) => b.kind === k)) base.push({ kind: k, label: k, icon: 'wallet' });
    }
    return base
      .map((b) => {
        const rs = rows.filter((o) => o.payment_method === b.kind);
        const amount = rs.reduce((t, o) => t + Number(o.total || 0), 0);
        return {
          ...b,
          count: rs.length,
          total: amount,
          pct: total > 0 ? Math.round((amount / total) * 100) : 0,
        };
      })
      .sort((a, b) => b.total - a.total);
  });

  cnt(v: number): string {
    return `${n(v)} ${pl(v, 'طلب واحد', 'طلبين', 'طلبات', 'طلب')}`;
  }

  icon(method: string): string {
    if (method === 'vodafone') return 'vodafone';
    if (method === 'instapay') return 'instapay';
    return 'cash';
  }

  when(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return `${n(d.getDate())}/${n(d.getMonth() + 1)} · ${n(String(d.getHours()).padStart(2, '0'))}:${n(String(d.getMinutes()).padStart(2, '0'))}`;
  }

  pay(o: AdminOrder): string {
    if (o.payment_method === 'cod') return 'عند الاستلام';
    if (o.payment_method === 'vodafone') return 'فودافون كاش';
    if (o.payment_method === 'instapay') return 'إنستاباي';
    return o.payment_label || o.payment_method;
  }

  statusLabel(s: string): string {
    const m: Record<string, string> = {
      new: 'جديد',
      confirmed: 'مؤكد',
      preparing: 'بيتجّهز',
      on_the_way: 'في الطريق',
      done: 'تم التسليم',
      canceled: 'ملغي',
    };
    return m[s] ?? s;
  }

  async pdf() {
    if (this.busy()) return;
    this.busy.set(true);
    const el = document.getElementById('rep-sheet');
    try {
      if (!el) throw new Error('مفيش ورقة');
      el.classList.add('on');
      await document.fonts.ready;
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
      const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
      const img = canvas.toDataURL('image/jpeg', 0.92);
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const w = 210;
      const h = (canvas.height * w) / canvas.width;
      doc.addImage(img, 'JPEG', 0, 0, w, Math.min(h, 297));

      const blob = doc.output('blob');
      if (!blob || blob.size < 1000) throw new Error('الملف طلع فاضي');

      const name = `briski-report-${this.from()}_${this.to()}.pdf`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        a.remove();
      }, 60000);

      this.toast.show('التقرير نزل');
    } catch (e: any) {
      this.toast.show('التقرير ماطلعش: ' + (e?.message ?? 'خطأ'));
    } finally {
      el?.classList.remove('on');
      this.busy.set(false);
    }
  }
}
