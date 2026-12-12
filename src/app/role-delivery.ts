import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AdminAuth } from './admin/admin-auth';
import { supabase } from './core/supabase';
import { n } from './core/format';

type C = { id: string; name: string; phone: string; is_active?: boolean };

/** تاب الدليفري في تطبيق الكاشير: كل الحسابات وحالتها (فاضي / مشغول) */
@Component({
  selector: 'app-role-delivery',
  template: `
    <div class="rd">
      <header class="rd-head">
        <div>
          <b>الدليفري</b>
          <span>{{ num(rows().length) }} حساب</span>
        </div>
        <button class="rd-out" type="button" (click)="out()">خروج</button>
      </header>

      <div class="rd-list">
        @for (c of rows(); track c.id) {
          <article class="rd-card">
            <span class="rd-av">{{ c.name.charAt(0) }}</span>
            <div class="rd-id">
              <b>{{ c.name }}</b>
              <em dir="ltr">{{ c.phone }}</em>
            </div>
            <span class="rd-state" [class.busy]="busy(c.id) > 0">
              {{ busy(c.id) > 0 ? 'مشغول · ' + busy(c.id) : 'فاضي' }}
            </span>
            <a class="rd-call" [href]="'tel:' + c.phone" aria-label="اتصال">{{ 'اتصال' }}</a>
          </article>
        }
        @if (!rows().length) {
          <p class="rd-empty">مفيش حسابات دليفري متسجلة لسه.</p>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .rd {
        min-height: 100vh;
        background: #fdf7ee;
        padding: 14px 14px 96px;
        display: grid;
        gap: 12px;
        align-content: start;
        font-family: inherit;
      }
      .rd-head {
        background: #630716;
        color: #fff;
        border-radius: 18px;
        padding: 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .rd-out {
        border: 1px solid rgba(255, 255, 255, 0.35);
        background: rgba(255, 255, 255, 0.12);
        color: #fff;
        font: inherit;
        font-size: 12.5px;
        font-weight: 900;
        border-radius: 12px;
        padding: 9px 16px;
      }
      .rd-head > div {
        display: grid;
        gap: 2px;
      }
      .rd-head b {
        font-size: 17px;
        font-weight: 900;
      }
      .rd-head span {
        font-size: 12px;
        font-weight: 800;
        color: #f2c98d;
      }
      .rd-list {
        display: grid;
        gap: 8px;
      }
      .rd-card {
        background: #fff;
        border: 1px solid #ede2d4;
        border-radius: 16px;
        padding: 11px 12px;
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .rd-av {
        width: 38px;
        height: 38px;
        border-radius: 12px;
        background: #fdf3e4;
        color: #630716;
        display: grid;
        place-items: center;
        font-weight: 900;
        flex: none;
      }
      .rd-id {
        display: grid;
        gap: 2px;
        min-width: 0;
      }
      .rd-id b {
        font-size: 13.5px;
        font-weight: 900;
        color: #2a1a14;
      }
      .rd-id em {
        font-size: 11.5px;
        font-style: normal;
        font-weight: 700;
        color: #7a6a5c;
      }
      .rd-state {
        margin-inline-start: auto;
        font-size: 11px;
        font-weight: 800;
        border-radius: 99px;
        padding: 4px 10px;
        background: #e6f4ea;
        color: #2f6b45;
        white-space: nowrap;
      }
      .rd-state.busy {
        background: #fdf3e4;
        color: #8a5a12;
      }
      .rd-call {
        font-size: 11.5px;
        font-weight: 900;
        color: #630716;
        border: 1px solid #eee3d5;
        border-radius: 10px;
        padding: 7px 10px;
        text-decoration: none;
        white-space: nowrap;
      }
      .rd-empty {
        text-align: center;
        color: #7a6a5c;
        font-size: 12.5px;
        font-weight: 700;
        padding: 18px;
      }
    `,
  ],
})
export class RoleDelivery {
  private readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);
  readonly rows = signal<C[]>([]);
  readonly counts = signal<Record<string, number>>({});
  num = n;

  constructor() {
    void this.load();
  }

  async out() {
    await this.auth.logout();
    this.router.navigateByUrl('/cashier/login');
  }

  busy(id: string): number {
    return this.counts()[id] || 0;
  }

  private async load() {
    if (!supabase) return;
    const c = await supabase.from('couriers').select('id,name,phone,is_active').order('name');
    this.rows.set(((c.data ?? []) as C[]).filter((x) => x.is_active !== false));
    const o = await supabase
      .from('orders')
      .select('courier_id')
      .in('status', ['confirmed', 'preparing', 'on_the_way'])
      .not('courier_id', 'is', null)
      .limit(500);
    const counts: Record<string, number> = {};
    for (const r of (o.data ?? []) as { courier_id: string }[]) {
      counts[r.courier_id] = (counts[r.courier_id] || 0) + 1;
    }
    this.counts.set(counts);
  }
}
