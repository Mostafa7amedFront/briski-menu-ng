import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { supabase } from '../core/supabase';

type Cashier = { user_id: string; email: string | null; role: string; created_at: string };

/** حسابات الكاشير: إنشاء وتعديل — شاشة الكاشير نفسها على /cashier */
@Component({
  selector: 'app-admin-cashiers',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>الكاشير</h1>
          <p class="adm-sub">حسابات الكاشير · بيدخل من نفس صفحة الدخول ويطلع له شاشته لوحده</p>
        </div>
        <button class="adm-btn primary sm" type="button" (click)="openNew()">+ كاشير جديد</button>
      </div>

      @if (msg()) {
        <p class="ds-err">{{ msg() }}</p>
      }

      @if (form()) {
        <section class="ds-card" style="padding:14px;display:grid;gap:9px">
          <b style="font-size:13.5px">{{ editing() ? 'تعديل كاشير' : 'كاشير جديد' }}</b>
          <input class="adm-input" placeholder="الاسم" [value]="name()" (input)="name.set(val($event))" />
          <input class="adm-input" placeholder="الموبايل (01xxxxxxxxx)" dir="ltr" [value]="phone()" (input)="phone.set(val($event))" />
          <input class="adm-input" placeholder="الإيميل (أو سيبه فاضي ويتكوّن من الموبايل)" dir="ltr" [value]="email()" (input)="email.set(val($event))" />
          <input class="adm-input" [placeholder]="editing() ? 'باسورد جديد (اختياري)' : 'الباسورد'" dir="ltr" [value]="pass()" (input)="pass.set(val($event))" />
          <div class="lst-acts" style="justify-content:flex-start">
            <button class="adm-btn primary sm" type="button" [disabled]="busy()" (click)="save()">
              {{ busy() ? 'بيحفظ…' : 'حفظ' }}
            </button>
            <button class="adm-btn ghost sm" type="button" (click)="form.set(false)">إلغاء</button>
          </div>
        </section>
      }

      @for (c of rows(); track c.user_id) {
        @if (menu() === c.user_id) {
          <div class="cc-scrim" (click)="menu.set(null)"></div>
        }
        <article class="cc row-cc">
          <div class="cc-top">
            <span class="cc-av">{{ (c.email || 'ك').charAt(0) }}</span>
            <span class="cc-id">
              <b dir="ltr">{{ c.email }}</b>
              <em>كاشير</em>
            </span>
            <span class="cc-state" [class.busy]="(live()[c.user_id] || 0) > 0">
              {{ (live()[c.user_id] || 0) > 0 ? 'مشغول · ' + live()[c.user_id] : 'فاضي' }}
            </span>
            <button
              class="cc-more"
              type="button"
              [attr.aria-label]="'خيارات ' + c.email"
              [attr.aria-expanded]="menu() === c.user_id"
              (click)="toggleMenu(c.user_id)"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="5" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="12" cy="19" r="1.9" />
              </svg>
            </button>
            @if (menu() === c.user_id) {
              <div class="cc-menu">
                <button class="cc-menu-i" type="button" (click)="editFrom(c)">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15.5V20M4 8.5h16M6 4.5h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/></svg>
                  تعديل الباسورد
                </button>
                @if (confirmId() === c.user_id) {
                  <div class="cc-menu-confirm">
                    <span>حذف الحساب نهائي؟</span>
                    <div class="cc-menu-row">
                      <button class="cc-menu-i danger solid" type="button" (click)="del(c)">تأكيد الحذف</button>
                      <button class="cc-menu-i" type="button" (click)="confirmId.set('')">إلغاء</button>
                    </div>
                  </div>
                } @else {
                  <button class="cc-menu-i danger" type="button" (click)="confirmId.set(c.user_id)">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>
                    حذف الحساب
                  </button>
                }
              </div>
            }
          </div>
          <div class="cc-foot">
            <a class="cc-open" [routerLink]="['/admin/cashiers', c.user_id]">
              <span>افتح البروفايل</span>
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
            </a>
          </div>
        </article>
      }

      @if (!rows().length) {
        <div class="cust-empty">
          <b>مفيش كاشير لسه</b>
          <span>اعمل أول حساب من «+ كاشير جديد»، وبعدها بيدخل من نفس صفحة الدخول.</span>
        </div>
      }
    </div>
  `,
})
export class AdminCashiers {
  readonly rows = signal<Cashier[]>([]);
  readonly live = signal<Record<string, number>>({});
  readonly form = signal(false);
  readonly editing = signal<string | null>(null);
  readonly busy = signal(false);
  readonly msg = signal('');
  readonly name = signal('');
  readonly phone = signal('');
  readonly email = signal('');
  readonly pass = signal('');
  readonly confirmId = signal('');
  readonly menu = signal<string | null>(null);

  constructor() {
    void this.load();
  }

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  private async token(): Promise<string | null> {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }

  async load() {
    const t = await this.token();
    if (!t) return;
    const res = await fetch('/api/staff', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` },
      body: JSON.stringify({ action: 'list', kind: 'cashier' }),
    });
    const out = await res.json().catch(() => ({}));
    if (res.ok) this.rows.set((out.cashiers ?? []) as Cashier[]);
    await this.loadLive();
  }

  /** مين مشغول: عدد الطلبات اللي في إيده دلوقتي */
  private async loadLive() {
    if (!supabase) return;
    const { data } = await supabase
      .from('orders')
      .select('confirmed_by')
      .in('status', ['confirmed', 'preparing', 'on_the_way'])
      .not('confirmed_by', 'is', null)
      .limit(500);
    const counts: Record<string, number> = {};
    for (const r of (data ?? []) as { confirmed_by: string }[]) {
      counts[r.confirmed_by] = (counts[r.confirmed_by] || 0) + 1;
    }
    this.live.set(counts);
  }

  toggleMenu(id: string) {
    this.menu.set(this.menu() === id ? null : id);
    this.confirmId.set('');
  }

  editFrom(c: Cashier) {
    this.menu.set(null);
    this.confirmId.set('');
    this.edit(c);
  }

  openNew() {
    this.editing.set(null);
    this.name.set('');
    this.phone.set('');
    this.email.set('');
    this.pass.set('');
    this.msg.set('');
    this.form.set(true);
  }

  edit(c: Cashier) {
    this.editing.set(c.user_id);
    this.name.set('');
    this.phone.set('');
    this.email.set(c.email ?? '');
    this.pass.set('');
    this.msg.set('');
    this.form.set(true);
  }

  async del(c: Cashier) {
    this.confirmId.set('');
    const t = await this.token();
    if (!t) return;
    const res = await fetch('/api/staff', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` },
      body: JSON.stringify({ action: 'delete', kind: 'cashier', user_id: c.user_id }),
    });
    if (!res.ok) {
      const out = await res.json().catch(() => ({}));
      this.msg.set(out.message || 'مقدرناش نحذف الحساب');
      return;
    }
    await this.load();
  }

  async save() {
    const t = await this.token();
    if (!t) {
      this.msg.set('الجلسة انتهت، سجّل دخول تاني.');
      return;
    }
    if (!this.editing() && (!this.name().trim() || !this.phone().trim())) {
      this.msg.set('الاسم والموبايل مطلوبين');
      return;
    }
    this.busy.set(true);
    this.msg.set('');
    const res = await fetch('/api/staff', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` },
      body: JSON.stringify({
        action: this.editing() ? 'update' : 'create',
        kind: 'cashier',
        user_id: this.editing(),
        name: this.name().trim() || this.email().trim(),
        phone: this.phone().trim(),
        email: this.email().trim(),
        password: this.pass(),
      }),
    });
    const out = await res.json().catch(() => ({}));
    this.busy.set(false);
    if (!res.ok) {
      this.msg.set(out.message || 'مقدرناش نحفظ الحساب');
      return;
    }
    this.form.set(false);
    await this.load();
  }
}
