import { Component, inject, signal } from '@angular/core';
import { AdminConfig, Coupon } from './admin-config';
import { n } from '../core/format';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-admin-coupons',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>كوبونات الخصم</h1>
          <p class="adm-sub">اعمل كود خصم، حدد نوعه وقيمته وعدد مرات الاستخدام، والعميل يكتبه في صفحة الدفع.</p>
        </div>
        <div class="lst-acts"><a class="adm-btn ghost" routerLink="/admin/coupon-cards">تصميمات الكوبون</a><button class="adm-btn primary" type="button" (click)="startNew()">+ كوبون جديد</button></div>
      </div>

      @if (cfg.error()) { <div class="adm-err">{{ cfg.error() }}</div> }

      @if (formOpen()) {
        <div class="adm-card">
          <div class="adm-card-h"><h2>{{ editId() ? 'تعديل الكوبون' : 'كوبون جديد' }}</h2></div>
          <div class="adm-grid2">
            <label class="adm-fld"><span>الكود</span>
              <input class="adm-input" dir="ltr" [value]="code()" (input)="code.set(val($event).toUpperCase())" placeholder="EID20" />
            </label>
            <label class="adm-fld"><span>النوع</span>
              <select class="adm-select" [value]="type()" (change)="setType(val($event))">
                <option value="percent">نسبة %</option>
                <option value="fixed">مبلغ ثابت ج.م</option>
              </select>
            </label>
            <label class="adm-fld"><span>{{ type() === 'percent' ? 'نسبة الخصم %' : 'قيمة الخصم (ج.م)' }}</span>
              <input class="adm-input" dir="ltr" inputmode="decimal" [value]="value()" (input)="value.set(val($event))" />
            </label>
            <label class="adm-fld"><span>أقل مبلغ للطلب (ج.م)</span>
              <input class="adm-input" dir="ltr" inputmode="decimal" [value]="minTotal()" (input)="minTotal.set(val($event))" />
            </label>
            <label class="adm-fld"><span>أقصى عدد استخدامات (فاضي = مفتوح)</span>
              <input class="adm-input" dir="ltr" inputmode="numeric" [value]="maxUses()" (input)="maxUses.set(val($event))" placeholder="50" />
            </label>
            <label class="adm-fld"><span>ينتهي في (اختياري)</span>
              <input class="adm-input" dir="ltr" type="date" [value]="expires()" (input)="expires.set(val($event))" />
            </label>
          </div>
          <label class="adm-switch-t">
            <input type="checkbox" [checked]="active()" (change)="active.set(chk($event))" /> الكوبون شغال
          </label>
          <div class="adm-actions">
            <button class="adm-btn primary" type="button" (click)="save()" [disabled]="busy()">حفظ</button>
            <button class="adm-btn" type="button" (click)="formOpen.set(false)">إلغاء</button>
            @if (msg()) { <span class="adm-hint bad">{{ msg() }}</span> }
          </div>
        </div>
      }

      <div class="adm-card">
        <div class="adm-card-h"><h2>الكوبونات ({{ n(cfg.coupons().length) }})</h2></div>
        @if (cfg.loading() && !cfg.coupons().length) {
          <p class="adm-muted">بيتحمّل…</p>
        }
        @for (c of cfg.coupons(); track c.id) {
          <article class="lst-item">
            <div class="lst-row">
              <span class="lst-av" style="font-size:12px">%</span>
              <span class="lst-main">
                <b class="lst-code" dir="ltr">{{ c.code }}</b>
                <span class="lst-cat">
                  {{ c.type === 'percent' ? n(c.value) + '% خصم' : n(c.value) + ' ج.م خصم' }}
                  · استُخدم {{ n(c.uses) }}{{ c.max_uses ? ' من ' + n(c.max_uses) : '' }}
                </span>
                <span class="lst-cat">
                  أقل طلب {{ n(c.min_total) }} ج.م{{ c.expires_at ? ' · ينتهي ' + c.expires_at.slice(0, 10) : '' }}
                </span>
              </span>
              <span class="lst-side">
                <span class="lst-chip" [attr.data-s]="c.active ? 'done' : 'canceled'">{{ c.active ? 'شغال' : 'متوقف' }}</span>
              </span>
            </div>
            <div class="lst-foot">
              <button class="lst-act-i" type="button" (click)="copy(c.code)">{{ copied() === c.code ? 'اتنسخ ✓' : 'نسخ الكود' }}</button>
              <button class="lst-act-i ico" type="button" (click)="edit(c)" aria-label="تعديل" title="تعديل"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="M13.5 6.5 17.5 10.5" /></svg></button>
              <button class="lst-act-i" type="button" (click)="toggle(c)">{{ c.active ? 'إيقاف' : 'تشغيل' }}</button>
              @if (confirmId() === c.id) {
                <button class="lst-act-i danger" type="button" (click)="del(c)">تأكيد الحذف</button>
                <button class="lst-act-i" type="button" (click)="confirmId.set('')">إلغاء</button>
              } @else {
                <button class="lst-act-i danger ico" type="button" (click)="confirmId.set(c.id)" aria-label="حذف" title="حذف"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6.5 7 7.6 20h8.8L17.5 7" /></svg></button>
              }
            </div>
          </article>
        }
        @if (!cfg.coupons().length && !cfg.loading()) {
          <p class="adm-muted">مفيش كوبونات لسه.</p>
        }
      </div>
    </div>
  `,
})
export class AdminCoupons {
  readonly cfg = inject(AdminConfig);
  n = n;

  readonly formOpen = signal(false);
  readonly editId = signal('');
  readonly code = signal('');
  readonly type = signal<'percent' | 'fixed'>('percent');
  readonly value = signal('10');
  readonly minTotal = signal('0');
  readonly maxUses = signal('');
  readonly expires = signal('');
  readonly active = signal(true);
  readonly busy = signal(false);
  readonly msg = signal('');
  readonly copied = signal('');
  readonly confirmId = signal('');

  constructor() {
    this.cfg.load();
  }

  val(e: Event) {
    return (e.target as HTMLInputElement | HTMLSelectElement).value;
  }
  setType(v: string) {
    this.type.set(v === 'fixed' ? 'fixed' : 'percent');
  }
  chk(e: Event) {
    return (e.target as HTMLInputElement).checked;
  }

  startNew() {
    this.editId.set('');
    this.code.set('');
    this.type.set('percent');
    this.value.set('10');
    this.minTotal.set('0');
    this.maxUses.set('');
    this.expires.set('');
    this.active.set(true);
    this.msg.set('');
    this.formOpen.set(true);
  }

  edit(c: Coupon) {
    this.editId.set(c.id);
    this.code.set(c.code);
    this.type.set(c.type);
    this.value.set(String(c.value));
    this.minTotal.set(String(c.min_total));
    this.maxUses.set(c.max_uses == null ? '' : String(c.max_uses));
    this.expires.set(c.expires_at ? c.expires_at.slice(0, 10) : '');
    this.active.set(c.active);
    this.msg.set('');
    this.formOpen.set(true);
  }

  async save() {
    this.busy.set(true);
    const e = await this.cfg.saveCoupon({
      id: this.editId() || undefined,
      code: this.code(),
      type: this.type(),
      value: Number(this.value() || 0),
      min_total: Number(this.minTotal() || 0),
      max_uses: this.maxUses() === '' ? null : Number(this.maxUses()),
      expires_at: this.expires() ? new Date(this.expires() + 'T23:59:59').toISOString() : null,
      active: this.active(),
    });
    this.busy.set(false);
    if (e) {
      this.msg.set(e);
      return;
    }
    this.formOpen.set(false);
  }

  async toggle(c: Coupon) {
    await this.cfg.saveCoupon({ ...c, active: !c.active });
  }

  async del(c: Coupon) {
    this.confirmId.set('');
    await this.cfg.deleteCoupon(c.id);
  }

  async copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      this.copied.set(code);
      setTimeout(() => this.copied.set(''), 1800);
    } catch {
      this.copied.set(code);
    }
  }
}
