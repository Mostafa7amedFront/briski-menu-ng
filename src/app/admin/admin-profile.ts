import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AdminAuth } from './admin-auth';
import { AdminData, AdminOrder } from './admin-data';
import { egp, n } from '../core/format';

/** حسابي في الأدمن: الاسم والدور، أرقام، تابات، بحث، وقايمة الطلبات. */
@Component({
  selector: 'app-admin-profile',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>{{ auth.email() || 'حسابي' }}</h1>
          <p class="adm-sub">أدمن · مدير المطعم</p>
        </div>
        <button class="ds-btn sm" type="button" (click)="out()">خروج</button>
      </div>

      <div class="cust-kpis">
        <div><span>كل الطلبات</span><b>{{ num(all().length) }}</b></div>
        <div><span>النهاردة</span><b>{{ num(today().length) }}</b></div>
        <div><span>اتسلّمت</span><b>{{ num(done().length) }}</b></div>
      </div>

      <div class="prof-tabs">
        <button type="button" [class.on]="tab() === 'today'" (click)="tab.set('today')">طلبات النهاردة <i>{{ num(today().length) }}</i></button>
        <button type="button" [class.on]="tab() === 'all'" (click)="tab.set('all')">كل الطلبات <i>{{ num(all().length) }}</i></button>
      </div>

      <label class="prof-search">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
        <input type="search" placeholder="دور برقم الطلب أو اسم العميل" [value]="q()" (input)="q.set(val($event))" aria-label="دور برقم الطلب أو اسم العميل" />
      </label>

      <section class="ds-card">
        @for (o of rows(); track o.id) {
          <a class="cust-ord" [routerLink]="['/admin/orders', o.id]">
            <div class="cust-ord-h">
              <b class="ord-no" dir="ltr">#{{ o.order_no }}</b>
              <span class="lst-chip" [attr.data-s]="o.status">{{ label(o.status) }}</span>
            </div>
            <div class="cust-ord-m">{{ o.customer_name }} · {{ when(o.created_at) }}</div>
            <div class="cust-ord-i"><span>{{ o.address }}</span></div>
            <div class="cust-ord-t">
              <span>{{ price(o.total) }}</span>
              <span>{{ pay(o.payment_method) }}</span>
            </div>
          </a>
        }
        @if (!rows().length) {
          <p class="adm-muted">مفيش طلبات مطابقة.</p>
        }
      </section>
    </div>
  `,
})
export class AdminProfile {
  readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);
  private readonly data = inject(AdminData);
  readonly tab = signal<'today' | 'all'>('today');
  readonly q = signal('');
  price = egp;
  num = n;

  readonly all = computed(() => this.data.orders());
  readonly today = computed(() => {
    const key = new Date().toISOString().slice(0, 10);
    return this.all().filter((o) => String(o.created_at || '').slice(0, 10) === key);
  });
  readonly done = computed(() => this.all().filter((o) => o.status === 'done'));

  private hit(o: AdminOrder): boolean {
    const s = this.q().trim().toLowerCase();
    if (!s) return true;
    return (o.order_no + ' ' + o.customer_name + ' ' + o.phone).toLowerCase().includes(s);
  }

  readonly rows = computed(() => {
    const base = this.tab() === 'today' ? this.today() : this.all();
    return base.filter((o) => this.hit(o));
  });

  val(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }

  when(v: string): string {
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  pay(v: string): string {
    return v === 'cod' ? 'كاش' : v === 'instapay' ? 'إنستاباي' : 'فودافون كاش';
  }

  label(s: string): string {
    const m: Record<string, string> = {
      new: 'جديد',
      confirmed: 'مؤكد',
      preparing: 'بيتجّهز',
      on_the_way: 'في الطريق',
      done: 'تم التسليم',
      canceled: 'ملغي',
    };
    return m[s] || s;
  }

  async out(): Promise<void> {
    await this.auth.logout();
    this.router.navigateByUrl('/admin/login');
  }
}
