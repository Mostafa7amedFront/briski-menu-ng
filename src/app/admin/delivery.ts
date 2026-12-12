import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { supabase } from '../core/supabase';
import { egp, n } from '../core/format';
import { waHref } from '../core/phone';

type Row = {
  id: string;
  user_id?: string | null;
  name: string;
  email: string;
  phone: string;
  plate?: string | null;
  id_photo_path?: string | null;
  is_active: boolean;
  orders_total?: number;
  delivered?: number;
  cod_collected?: number;
  in_hand?: number;
  courier_id?: string;
};

/** إدارة الدليفري: إنشاء/تعديل الحساب + إحصائيات كل واحد وحالته الحية. */
@Component({
  selector: 'app-admin-delivery',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>الدليفري</h1>
          <p class="adm-sub">{{ n(rows().length) }} حساب · الحالة الحية بتتحسب من طلباتهم</p>
        </div>
        <button class="adm-btn primary sm" type="button" (click)="openNew()">+ دليفري جديد</button>
      </div>

      @if (msg()) { <p class="ds-err">{{ msg() }}</p> }

      @if (form()) {
        <section class="ds-card" style="padding:14px;display:grid;gap:9px">
          <b style="font-size:13.5px">{{ editing() ? 'تعديل دليفري' : 'دليفري جديد' }}</b>
          <input class="adm-input" placeholder="الاسم" [value]="name()" (input)="name.set(val($event))" />
          <input class="adm-input" placeholder="الموبايل (01xxxxxxxxx)" dir="ltr" [value]="phone()" (input)="phone.set(val($event))" />
          <input class="adm-input" placeholder="الإيميل اللي هيتعمله (أو اكتبه من الموبايل)" dir="ltr" [value]="email()" (input)="email.set(val($event))" />
          <input class="adm-input" placeholder="الباسورد" dir="ltr" [value]="pass()" (input)="pass.set(val($event))" />
          <input class="adm-input" placeholder="رقم اللوحة (اختياري)" [value]="plate()" (input)="plate.set(val($event))" />
          <div class="lst-acts" style="justify-content:flex-start">
            <button class="adm-btn primary sm" type="button" [disabled]="busy()" (click)="save()">{{ busy() ? 'بيحفظ…' : 'حفظ' }}</button>
            <button class="adm-btn ghost sm" type="button" (click)="form.set(false)">إلغاء</button>
          </div>
        </section>
      }

      <div class="cc-list">
      @for (r of rows(); track r.id) {
        <article class="cc stf" [routerLink]="['/admin/delivery', r.id]">
          <div class="cc-top">
            <span class="cc-av">{{ r.name.charAt(0) }}</span>
            <span class="cc-id">
              <b>{{ r.name }}</b>
              <em dir="ltr">{{ r.phone }}</em>
              <em dir="ltr" class="cc-mail">{{ r.email }}</em>
            </span>
            <span class="cc-state" [class.busy]="(r.in_hand || 0) > 0">
              {{ (r.in_hand || 0) > 0 ? 'في مشوار · ' + n(r.in_hand || 0) : 'فاضي' }}
            </span>
          </div>
          <div class="cc-nums">
            <div><span>الطلبات</span><b>{{ n(r.orders_total || 0) }}</b></div>
            <div><span>اتسلّم</span><b>{{ n(r.delivered || 0) }}</b></div>
            <div><span>كاش محصّل</span><b>{{ price(r.cod_collected || 0) }}</b></div>
          </div>
          <div class="stf-acts">
            <a class="qa-btn" [href]="'tel:' + r.phone" aria-label="اتصال" (click)="$event.stopPropagation()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="15" height="15"><path d="M6.6 3.5h2.2l1.5 3.7-1.9 1.4a12.3 12.3 0 0 0 5.5 5.5l1.4-1.9 3.7 1.5v2.2a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" /></svg><span>اتصال</span></a>
            <a class="qa-btn wa" [href]="wa(r.phone)" target="_blank" rel="noopener" aria-label="واتساب" (click)="$event.stopPropagation()"><svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.16 8.16 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.98-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.48c-.16 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.16 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.22-.17-.47-.29Z" /></svg><span>واتساب</span></a>
            <a class="qa-btn ico" [routerLink]="['/admin/delivery', r.id]" aria-label="البروفايل" title="البروفايل" (click)="$event.stopPropagation()"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="3.4" /><path d="M5 20c0-3.3 3.1-5.6 7-5.6s7 2.3 7 5.6" /></svg></a>
            <button class="qa-btn ico" type="button" (click)="$event.stopPropagation(); edit(r)" aria-label="تعديل" title="تعديل"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="M13.5 6.5 17.5 10.5" /></svg></button>
            <button class="qa-btn danger ico" type="button" (click)="$event.stopPropagation(); askDelete(r)" aria-label="حذف" title="حذف"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6.5 7 7.6 20h8.8L17.5 7" /></svg></button>
          </div>
        </article>
      }

      </div>

      @if (!rows().length) {
        <div class="cust-empty"><b>مفيش دليفري لسه</b><span>اعمل أول حساب من «+ دليفري جديد».</span></div>
      }

      @if (delTarget()) {
        <div class="dlg-scrim" (click)="delTarget.set(null)"></div>
        <div class="dlg" role="dialog" aria-modal="true">
          <b>هل تريد حذف الشخص ده؟</b>
          <span>{{ delTarget()!.name }}</span>
          <div class="dlg-b">
            <button class="ok" type="button" (click)="confirmDelete()">موافق</button>
            <button type="button" (click)="delTarget.set(null)">إلغاء</button>
          </div>
        </div>
      }
    </div>
  `,
})
export class AdminDelivery {
  readonly rows = signal<Row[]>([]);
  readonly form = signal(false);
  readonly editing = signal<string | null>(null);
  readonly busy = signal(false);
  readonly msg = signal('');
  readonly name = signal('');
  readonly phone = signal('');
  readonly email = signal('');
  readonly pass = signal('');
  readonly plate = signal('');
  readonly confirmId = signal('');
  readonly delTarget = signal<Row | null>(null);
  private userId: string | null = null;
  price = egp;
  n = n;
  wa = waHref;

  constructor() {
    void this.load();
  }

  async load() {
    if (!supabase) return;
    const c = await supabase.from('couriers').select('*').order('created_at', { ascending: false });
    const list = (c.data ?? []) as Row[];
    const s = await supabase.from('courier_stats').select('*');
    const stats = new Map<string, Row>();
    for (const r of (s.data ?? []) as Row[]) if (r.courier_id) stats.set(r.courier_id, r);
    this.rows.set(
      list.map((r) => ({ ...r, ...(stats.get(r.id) ?? {}) }))
    );
  }

  openNew() {
    this.editing.set(null);
    this.userId = null;
    this.name.set('');
    this.phone.set('');
    this.email.set('');
    this.pass.set('');
    this.plate.set('');
    this.msg.set('');
    this.form.set(true);
  }

  edit(r: Row) {
    this.editing.set(r.id);
    this.userId = r.user_id ?? null;
    this.name.set(r.name);
    this.phone.set(r.phone);
    this.email.set(r.email);
    this.pass.set('');
    this.plate.set(r.plate ?? '');
    this.msg.set('');
    this.form.set(true);
  }

  askDelete(r: Row) {
    this.delTarget.set(r);
  }

  confirmDelete() {
    const r = this.delTarget();
    this.delTarget.set(null);
    if (r) void this.del(r);
  }

  async del(r: Row) {
    this.confirmId.set('');
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    const res = await fetch('/api/staff', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'delete', kind: 'courier', id: r.id, user_id: r.user_id || null }),
    });
    if (!res.ok) {
      const out = await res.json().catch(() => ({}));
      this.msg.set(out.message || 'مقدرناش نحذف الحساب');
      return;
    }
    await this.load();
  }

  async save() {
    if (!supabase) return;
    this.busy.set(true);
    this.msg.set('');
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      this.busy.set(false);
      this.msg.set('الجلسة انتهت، سجّل دخول تاني.');
      return;
    }
    const res = await fetch('/api/staff', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({
        action: this.editing() ? 'update' : 'create',
        kind: 'courier',
        id: this.editing(),
        user_id: this.userId,
        name: this.name().trim(),
        phone: this.phone().trim(),
        email: this.email().trim(),
        password: this.pass(),
        plate: this.plate().trim(),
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

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }
}
