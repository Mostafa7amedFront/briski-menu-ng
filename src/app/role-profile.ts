import { Component, computed, inject, signal } from '@angular/core';
import { supabase } from './core/supabase';
import { egp, n } from './core/format';
import { Router } from '@angular/router';
import { AdminAuth } from './admin/admin-auth';

type O = {
  id: string;
  order_no: string;
  customer_name: string;
  address: string;
  total: number;
  status: string;
  payment_method: string;
  created_at: string;
};

/**
 * بروفايل الموظف جوه تطبيقه هو: عدّاداته وطلباته، كتانب في الشريط السفلي.
 * الكاشير يشوف اللي استلمه، والدليفري يشوف مشاويره والمحصّل.
 */
@Component({
  selector: 'app-role-profile',
  template: `
    <div class="rp">
      <header class="rp-head">
        <div class="rp-id">
          <b>{{ who() || 'حسابي' }}</b>
          <span>{{ roleName() }}</span>
        </div>
        <button class="rp-out" type="button" (click)="out()">خروج</button>
      </header>

      <div class="rp-nums">
        @for (k of kpis(); track k.l) {
          <div class="rp-num">
            <span>{{ k.l }}</span>
            <b>{{ k.v }}</b>
          </div>
        }
      </div>

      <section class="rp-card">
        <div class="rp-card-h">
          <b>{{ role() === 'courier' ? 'مشاويري' : 'طلباتي' }}</b>
          <span>{{ num(orders().length) }}</span>
        </div>
        @for (o of orders(); track o.id) {
          <div class="rp-ord">
            <div class="rp-ord-t">
              <b class="ord-no" dir="ltr">#{{ o.order_no }}</b>
              <span class="rp-chip" [attr.data-s]="o.status">{{ label(o.status) }}</span>
            </div>
            <div class="rp-ord-m">{{ o.customer_name }} · {{ price(o.total) }}</div>
            <div class="rp-ord-a">{{ o.address }}</div>
          </div>
        }
        @if (!orders().length) {
          <p class="rp-empty">مفيش طلبات متسجلة باسمك لسه.</p>
        }
      </section>
    </div>
  `,
  styles: [
    `
      .rp {
        min-height: 100vh;
        background: #fdf7ee;
        padding: 14px 14px 96px;
        display: grid;
        gap: 12px;
        align-content: start;
        font-family: inherit;
      }
      .rp-head {
        background: #630716;
        color: #fff;
        border-radius: 18px;
        padding: 16px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .rp-id {
        display: grid;
        gap: 2px;
      }
      .rp-out {
        flex: none;
        border: 1px solid rgba(255, 255, 255, 0.35);
        background: rgba(255, 255, 255, 0.12);
        color: #fff;
        font: inherit;
        font-size: 12.5px;
        font-weight: 900;
        border-radius: 12px;
        padding: 9px 16px;
      }
      .rp-head b {
        font-size: 17px;
        font-weight: 900;
      }
      .rp-head span {
        font-size: 12px;
        font-weight: 800;
        color: #f2c98d;
      }
      .rp-nums {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
      }
      .rp-num {
        background: #fff;
        border: 1px solid #ede2d4;
        border-radius: 14px;
        padding: 10px;
        display: grid;
        gap: 4px;
        text-align: center;
      }
      .rp-num span {
        font-size: 11px;
        font-weight: 800;
        color: #7a6a5c;
      }
      .rp-num b {
        font-size: 19px;
        font-weight: 900;
        color: #630716;
      }
      .rp-card {
        background: #fff;
        border: 1px solid #ede2d4;
        border-radius: 18px;
        padding: 12px;
        display: grid;
        gap: 10px;
      }
      .rp-card-h {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .rp-card-h b {
        font-size: 14px;
        font-weight: 900;
        color: #2a1a14;
      }
      .rp-card-h span {
        font-size: 12px;
        font-weight: 800;
        color: #7a6a5c;
      }
      .rp-ord {
        border: 1px solid #f0e6d8;
        border-radius: 14px;
        padding: 10px;
        display: grid;
        gap: 4px;
      }
      .rp-ord-t {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .rp-ord-t b {
        font-size: 13px;
        font-weight: 900;
        color: #2a1a14;
      }
      .rp-chip {
        font-size: 11px;
        font-weight: 800;
        border-radius: 99px;
        padding: 3px 9px;
        background: #fdf3e4;
        color: #8a5a12;
      }
      .rp-chip[data-s='done'] {
        background: #e6f4ea;
        color: #2f6b45;
      }
      .rp-chip[data-s='canceled'] {
        background: #fdecee;
        color: #a3131f;
      }
      .rp-ord-m,
      .rp-ord-a {
        font-size: 12px;
        color: #7a6a5c;
        font-weight: 700;
      }
      .rp-empty {
        margin: 4px 0 8px;
        font-size: 12.5px;
        color: #7a6a5c;
        font-weight: 700;
        text-align: center;
      }
    `,
  ],
})
export class RoleProfile {
  private readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);
  readonly orders = signal<O[]>([]);
  readonly who = signal('');
  readonly role = signal<'admin' | 'cashier' | 'courier' | null>(null);
  price = egp;
  num = n;

  readonly kpis = computed(() => {
    const all = this.orders();
    if (this.role() === 'courier') {
      const live = all.filter((o) => ['confirmed', 'preparing', 'on_the_way'].includes(o.status));
      const done = all.filter((o) => o.status === 'done');
      const cash = done
        .filter((o) => o.payment_method === 'cod')
        .reduce((s, o) => s + Number(o.total || 0), 0);
      return [
        { l: 'في إيدي', v: this.num(live.length) },
        { l: 'وصّلت', v: this.num(done.length) },
        { l: 'كاش محصّل', v: this.price(cash) },
      ];
    }
    const live = all.filter((o) => ['confirmed', 'preparing', 'on_the_way'].includes(o.status));
    const done = all.filter((o) => o.status === 'done');
    return [
      { l: 'استلمت', v: this.num(all.length) },
      { l: 'شغال دلوقتي', v: this.num(live.length) },
      { l: 'اتسلّمت', v: this.num(done.length) },
    ];
  });

  constructor() {
    void this.boot();
  }

  /** خروج حقيقي: بيفصل الجلسة ويرجّع لصفحة دخول نفس الدور */
  async out() {
    const role = this.role();
    await this.auth.logout();
    this.router.navigateByUrl(
      role === 'courier' ? '/courier/login' : role === 'cashier' ? '/cashier/login' : '/admin/login',
    );
  }

  roleName(): string {
    const r = this.role();
    return r === 'courier' ? 'دليفري' : r === 'cashier' ? 'كاشير' : 'أدمن';
  }

  private async boot() {
    const el = document.documentElement.getAttribute('data-role');
    this.role.set(el === 'courier' ? 'courier' : el === 'cashier' ? 'cashier' : 'admin');
    this.who.set(await this.auth.displayName());
    if (!supabase) return;

    if (this.role() === 'courier') {
      const me = await supabase.from('couriers').select('id').maybeSingle();
      const id = (me.data?.id as string) ?? '';
      if (!id) return;
      const { data } = await supabase
        .from('orders')
        .select('id,order_no,customer_name,address,total,status,payment_method,created_at')
        .eq('courier_id', id)
        .order('created_at', { ascending: false })
        .limit(40);
      this.orders.set((data ?? []) as O[]);
      return;
    }

    const uid = (await supabase.auth.getUser()).data.user?.id;
    if (!uid) return;
    const { data } = await supabase
      .from('orders')
      .select('id,order_no,customer_name,address,total,status,payment_method,created_at')
      .eq('confirmed_by', uid)
      .order('created_at', { ascending: false })
      .limit(40);
    this.orders.set((data ?? []) as O[]);
  }

  label(s: string): string {
    const m: Record<string, string> = {
      pending_payment: 'مستني الدفع',
      new: 'جديد',
      confirmed: 'اتسلم',
      preparing: 'بيتجّهز',
      on_the_way: 'في الطريق',
      done: 'اتسلّم',
      canceled: 'ملغي',
    };
    return m[s] ?? s;
  }
}
