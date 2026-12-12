import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { supabase } from '../core/supabase';
import { egp, n } from '../core/format';

type Cashier = { user_id: string; email: string | null; role: string; created_at: string };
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
  courier_id?: string | null;
  confirmed_at?: string | null;
  delivered_at?: string | null;
};
type Ev = { order_id: string; at: string; kind: string; to_status?: string | null; actor_role?: string | null };

/**
 * بروفايل الكاشير في الأدمن: عدده، اللي أكده، اللي رفضه، وطلباته وصلت فين.
 * نفس تخطيط بروفايل الدليفري.
 */
@Component({
  selector: 'app-admin-cashier-profile',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head has-menu">
        <div>
          <h1>{{ c()?.email || 'كاشير' }}</h1>
          <p class="adm-sub">كاشير · اتعمل {{ when(c()?.created_at || '') }}</p>
        </div>
        <div class="adm-head-acts">
          <a class="ds-btn sm" routerLink="/admin/cashiers">رجوع</a>
          @if (c()) {
            <div class="cc-menu-wrap">
              <button
                class="cc-more"
                type="button"
                aria-label="خيارات الحساب"
                [attr.aria-expanded]="menuOpen()"
                (click)="menuOpen.set(!menuOpen())"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                  <circle cx="12" cy="5" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="12" cy="19" r="1.9" />
                </svg>
              </button>
              @if (menuOpen()) {
                <div class="cc-scrim" (click)="menuOpen.set(false)"></div>
                <div class="cc-menu">
                  <button class="cc-menu-i" type="button" (click)="openPw()">تعديل الباسورد</button>
                  @if (confirmDel()) {
                    <div class="cc-menu-confirm">
                      <span>حذف الحساب نهائي؟</span>
                      <div class="cc-menu-row">
                        <button class="cc-menu-i danger solid" type="button" [disabled]="busy()" (click)="remove()">
                          {{ busy() ? 'بيحذف…' : 'تأكيد الحذف' }}
                        </button>
                        <button class="cc-menu-i" type="button" (click)="confirmDel.set(false)">إلغاء</button>
                      </div>
                    </div>
                  } @else {
                    <button class="cc-menu-i danger" type="button" (click)="confirmDel.set(true)">حذف الحساب</button>
                  }
                </div>
              }
            </div>
          }
        </div>
      </div>

      @if (msg()) { <p class="ds-err">{{ msg() }}</p> }

      @if (pwOpen()) {
        <section class="ds-card" style="padding:14px;display:grid;gap:9px">
          <b style="font-size:13.5px">باسورد جديد</b>
          <input
            class="adm-input"
            dir="ltr"
            placeholder="6 حروف على الأقل"
            [value]="pw()"
            (input)="pw.set(val($event))"
          />
          <div class="lst-acts" style="justify-content:flex-start">
            <button class="adm-btn primary sm" type="button" [disabled]="busy()" (click)="savePw()">
              {{ busy() ? 'بيحفظ…' : 'حفظ' }}
            </button>
            <button class="adm-btn ghost sm" type="button" (click)="pwOpen.set(false)">إلغاء</button>
          </div>
        </section>
      }

      @if (!c()) {
        <div class="cust-empty"><b>مفيش كاشير بالحساب ده</b><span>ارجع لقايمة الكاشيرين واختار واحد تاني.</span></div>
      } @else {
        <div class="cust-kpis">
          <div><span>شغال دلوقتي</span><b>{{ num(live().length) }}</b></div>
          <div><span>اتسلّمت</span><b>{{ num(delivered().length) }}</b></div>
          <div><span>رفض دفع</span><b>{{ num(rejected().length) }}</b></div>
        </div>

        <div class="prof-tabs">
          <button type="button" [class.on]="tab() === 'now'" (click)="tab.set('now')">شغال دلوقتي <i>{{ num(live().length) }}</i></button>
          <button type="button" [class.on]="tab() === 'done'" (click)="tab.set('done')">آخر طلباته <i>{{ num(recent().length) }}</i></button>
        </div>

        <label class="prof-search">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
          <input type="search" placeholder="دور برقم الطلب أو اسم العميل" [value]="q()" (input)="q.set(val($event))" aria-label="دور برقم الطلب أو اسم العميل" />
        </label>

        @if (tab() === 'now') {
          <section class="ds-card">
          @for (o of liveF(); track o.id) {
            <a class="cust-ord" [routerLink]="['/admin/orders', o.id]">
              <div class="cust-ord-h">
                <b class="ord-no" dir="ltr">#{{ o.order_no }}</b>
                <span class="lst-chip" [attr.data-s]="o.status">{{ label(o.status) }}</span>
              </div>
              <div class="cust-ord-m">{{ o.customer_name }} · {{ when(o.created_at) }}</div>
              <div class="cust-ord-i"><span>{{ o.address }}</span></div>
              <div class="cust-ord-t">
                <span>{{ pay(o.payment_method) }} · {{ price(o.total) }}</span>
                <span>{{ courierName(o.courier_id) || 'مفيش كوري' }}</span>
              </div>
            </a>
          }
          @if (!live().length) {
            <p class="adm-muted">مفيش طلبات في إيده دلوقتي.</p>
          }
          </section>
        } @else {
          <section class="ds-card">
          @for (o of recentF(); track o.id) {
            <a class="cust-ord" [routerLink]="['/admin/orders', o.id]">
              <div class="cust-ord-h">
                <b class="ord-no" dir="ltr">#{{ o.order_no }}</b>
                <span class="lst-chip" [attr.data-s]="o.status">{{ label(o.status) }}</span>
              </div>
              <div class="cust-ord-m">{{ o.customer_name }} · {{ when(o.created_at) }}</div>
              <div class="cust-ord-t">
                <span>{{ price(o.total) }}</span>
                <span>{{ lastMove(o.id) }}</span>
              </div>
            </a>
          }
          @if (!recent().length) {
            <p class="adm-muted">لسه مفيش طلبات اتسجلت باسمه.</p>
          }
          </section>
        }
      }
    </div>
  `,
})
export class AdminCashierProfile {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly menuOpen = signal(false);
  readonly confirmDel = signal(false);
  readonly pwOpen = signal(false);
  readonly pw = signal('');
  readonly msg = signal('');
  readonly busy = signal(false);
  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }
  readonly c = signal<Cashier | null>(null);
  readonly tab = signal<'now' | 'done'>('now');
  readonly q = signal('');
  private hit(o: O): boolean {
    const s = this.q().trim().toLowerCase();
    if (!s) return true;
    return (o.order_no + ' ' + o.customer_name + ' ' + o.phone).toLowerCase().includes(s);
  }
  readonly liveF = computed(() => this.live().filter((o) => this.hit(o)));
  readonly recentF = computed(() => this.recent().filter((o) => this.hit(o)));
  readonly orders = signal<O[]>([]);
  readonly events = signal<Ev[]>([]);
  readonly couriers = signal<Record<string, string>>({});
  price = egp;
  num = n;

  readonly taken = computed(() => this.orders());
  readonly live = computed(() =>
    this.orders().filter((o) => ['confirmed', 'preparing', 'on_the_way'].includes(o.status)),
  );
  readonly delivered = computed(() => this.orders().filter((o) => o.status === 'done'));
  readonly rejected = computed(() =>
    this.orders().filter((o) => o.status === 'canceled'),
  );
  readonly recent = computed(() =>
    [...this.orders()]
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
      .slice(0, 25),
  );

  constructor() {
    void this.load();
  }

  private async load() {
    if (!supabase) return;
    const id = this.route.snapshot.paramMap.get('id') || '';
    // صف الكاشير بيتقرا من الـ API بمفتاح السيرفر، لأن RLS بتخلي الأدمن يشوف صفه هو بس
    const { data: sess } = await supabase.auth.getSession();
    const token = sess.session?.access_token;
    if (token) {
      const res = await fetch('/api/staff', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'list', kind: 'cashier' }),
      });
      const out = await res.json().catch(() => ({}));
      const hit = ((out.cashiers ?? []) as Cashier[]).find((x) => x.user_id === id);
      if (hit) this.c.set(hit);
    }

    const o = await supabase
      .from('orders')
      .select(
        'id,order_no,customer_name,phone,address,total,status,payment_method,created_at,courier_id,confirmed_at,delivered_at',
      )
      .eq('confirmed_by', id)
      .order('created_at', { ascending: false })
      .limit(60);
    this.orders.set((o.data ?? []) as O[]);

    const ids = (o.data ?? []).map((r: O) => r.id);
    if (ids.length) {
      const ev = await supabase
        .from('order_events')
        .select('order_id,at,kind,to_status,actor_role')
        .in('order_id', ids)
        .order('at', { ascending: false })
        .limit(300);
      this.events.set((ev.data ?? []) as Ev[]);
    }

    const cr = await supabase.from('couriers').select('id,name');
    const map: Record<string, string> = {};
    for (const r of (cr.data ?? []) as { id: string; name: string }[]) map[r.id] = r.name;
    this.couriers.set(map);
  }

  private async token(): Promise<string | null> {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }

  openPw() {
    this.menuOpen.set(false);
    this.confirmDel.set(false);
    this.pw.set('');
    this.msg.set('');
    this.pwOpen.set(true);
  }

  async savePw() {
    const id = this.c()?.user_id;
    const pass = this.pw();
    if (!id) return;
    if (pass.length < 6) {
      this.msg.set('الباسورد لازم 6 حروف على الأقل');
      return;
    }
    const t = await this.token();
    if (!t) return;
    this.busy.set(true);
    const res = await fetch('/api/staff', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` },
      body: JSON.stringify({ action: 'update', kind: 'cashier', user_id: id, password: pass, name: this.c()?.email, phone: '' }),
    });
    this.busy.set(false);
    if (!res.ok) {
      const out = await res.json().catch(() => ({}));
      this.msg.set(out.message || 'مقدرناش نحفظ الباسورد');
      return;
    }
    this.pwOpen.set(false);
    this.msg.set('');
  }

  async remove() {
    const id = this.c()?.user_id;
    if (!id) return;
    const t = await this.token();
    if (!t) return;
    this.busy.set(true);
    const res = await fetch('/api/staff', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` },
      body: JSON.stringify({ action: 'delete', kind: 'cashier', user_id: id }),
    });
    this.busy.set(false);
    if (!res.ok) {
      const out = await res.json().catch(() => ({}));
      this.msg.set(out.message || 'مقدرناش نحذف الحساب');
      return;
    }
    this.router.navigateByUrl('/admin/cashiers');
  }

  courierName(id?: string | null): string {
    return id ? this.couriers()[id] || '' : '';
  }

  lastMove(orderId: string): string {
    const e = this.events().find((x) => x.order_id === orderId);
    if (!e) return '';
    return `${this.label(e.to_status || '')} · ${this.when(e.at)}`;
  }

  label(s: string): string {
    const m: Record<string, string> = {
      pending_payment: 'مستني تأكيد الدفع',
      new: 'جديد',
      confirmed: 'اتسلم من الكاشير',
      preparing: 'بيتجّهز',
      on_the_way: 'في الطريق',
      done: 'اتسلّم للعميل',
      canceled: 'ملغي',
    };
    return m[s] ?? s;
  }

  pay(m: string): string {
    const map: Record<string, string> = { cod: 'كاش', vodafone: 'فودافون كاش', instapay: 'إنستاباي' };
    return map[m] ?? m;
  }

  when(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const day = d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
    const ap = d.getHours() < 12 ? 'ص' : 'م';
    return `${day} · ${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${ap}`;
  }
}
