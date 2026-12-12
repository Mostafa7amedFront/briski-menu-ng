import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { supabase } from '../core/supabase';

type Cashier = { user_id: string; email: string | null; role: string; created_at: string; name?: string; phone?: string };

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
        <article class="cc stf">
          <div class="cc-top">
            <span class="cc-av">{{ (c.name || c.email || 'ك').charAt(0) }}</span>
            <span class="cc-id">
              <b>{{ c.name || c.email || 'كاشير' }}</b>
              @if (c.phone) {
                <em dir="ltr">{{ c.phone }}</em>
              }
            </span>
            <span class="cc-state" [class.busy]="(live()[c.user_id] || 0) > 0">
              {{ (live()[c.user_id] || 0) > 0 ? 'مشغول · ' + live()[c.user_id] : 'فاضي' }}
            </span>
          </div>
          <div class="stf-acts">
            <a class="qa-btn" [routerLink]="['/admin/cashiers', c.user_id]"><span>افتح البروفايل</span></a>
            <button class="qa-btn ico" type="button" (click)="edit(c)" aria-label="تعديل" title="تعديل"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="M13.5 6.5 17.5 10.5" /></svg></button>
            <button class="qa-btn danger ico" type="button" (click)="askDelete(c)" aria-label="حذف" title="حذف"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6.5 7 7.6 20h8.8L17.5 7" /></svg></button>
          </div>
        </article>
      }

      @if (!rows().length) {
        <div class="cust-empty">
          <b>مفيش كاشير لسه</b>
          <span>اعمل أول حساب من «+ كاشير جديد»، وبعدها بيدخل من نفس صفحة الدخول.</span>
        </div>
      }

      @if (delTarget()) {
        <div class="dlg-scrim" (click)="delTarget.set(null)"></div>
        <div class="dlg" role="dialog" aria-modal="true">
          <b>هل تريد حذف الشخص ده؟</b>
          <span>{{ delTarget()!.name || delTarget()!.email }}</span>
          <div class="dlg-b">
            <button class="ok" type="button" (click)="confirmDelete()">موافق</button>
            <button type="button" (click)="delTarget.set(null)">إلغاء</button>
          </div>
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
  readonly delTarget = signal<Cashier | null>(null);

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

  askDelete(c: Cashier) {
    this.delTarget.set(c);
  }

  confirmDelete() {
    const c = this.delTarget();
    this.delTarget.set(null);
    if (c) void this.del(c);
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
