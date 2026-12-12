import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminConfig, PayMethod } from './admin-config';

/** صفحة طرق الدفع لوحدها: إضافة وتعديل وإيقاف وحذف وجهات التحويل. */
@Component({
  selector: 'app-admin-payments',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>طرق الدفع</h1>
          <p class="adm-sub">ضيف اللي تحبه: النوع والرقم أو العنوان. اللي بيظهر للعميل هو الطرق الشغالة اللي معاها رقم مكتوب بس.</p>
        </div>
        @if (!payForm()) {
          <button class="adm-btn primary" type="button" (click)="open()">+ طريقة دفع</button>
        }
      </div>

      @if (cfg.error()) { <div class="adm-err">{{ cfg.error() }}</div> }

      <div class="ds-stack">
        @if (payForm()) {
          <section class="ds-card">
            <div class="ds-card-h"><h2>{{ editId() ? 'تعديل الطريقة' : 'طريقة جديدة' }}</h2></div>
            <div class="ds-grid2">
              <label class="ds-field">
                <span>النوع</span>
                <select class="ds-in" [value]="kind()" (change)="setKind(val($event))">
                  <option value="vodafone">فودافون كاش</option>
                  <option value="instapay">إنستاباي</option>
                </select>
              </label>
              <label class="ds-field">
                <span>{{ kind() === 'vodafone' ? 'رقم المحفظة' : 'العنوان أو IPA' }}</span>
                <input class="ds-in" dir="ltr" [value]="value()" (input)="value.set(val($event))" [placeholder]="kind() === 'vodafone' ? '01XXXXXXXXX' : 'name@instapay'" />
              </label>
              <label class="ds-field">
                <span>اسم صاحب الحساب (اختياري)</span>
                <input class="ds-in" [value]="holder()" (input)="holder.set(val($event))" placeholder="بريسكي" />
              </label>
              <label class="ds-field">
                <span>ملاحظة تظهر للعميل (اختياري)</span>
                <input class="ds-in" [value]="title()" (input)="title.set(val($event))" placeholder="حوّل المبلغ وابعت الإيصال" />
              </label>
            </div>
            <div class="ds-acts" style="padding:0">
              <button class="ds-btn primary sm" type="button" (click)="save()" [disabled]="busy()">
                {{ editId() ? 'حفظ التعديل' : 'إضافة' }}
              </button>
              <button class="ds-btn sm" type="button" (click)="close()">إلغاء</button>
              @if (msg()) { <span class="ds-err">{{ msg() }}</span> }
            </div>
          </section>
        }

        @for (m of cfg.payMethods(); track m.id) {
          <article class="lst-item pay-item">
            <div class="lst-row pay-row">
              <span class="lst-thumb">
                <img src="img/icons/wallet.svg" alt="" />
              </span>
              <span class="lst-main">
                <span class="pay-name">
                  <b>{{ kindLabel(m.kind) }}</b>
                  <span class="lst-chip" [attr.data-s]="m.active ? 'done' : 'canceled'">{{ m.active ? 'شغالة' : 'متوقفة' }}</span>
                </span>
                <span class="pay-num" dir="ltr">{{ m.value }}</span>
                <span class="lst-prod">{{ m.holder || m.title || 'من غير اسم صاحب الحساب' }}</span>
              </span>
            </div>
            <div class="lst-foot">
              <button class="lst-act-i ico" type="button" (click)="edit(m)" aria-label="تعديل" title="تعديل"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="M13.5 6.5 17.5 10.5" /></svg></button>
              <button class="lst-act-i" type="button" (click)="toggle(m)">{{ m.active ? 'إيقاف' : 'تشغيل' }}</button>
              @if (confirmId() === m.id) {
                <button class="lst-act-i danger" type="button" (click)="del(m)">تأكيد الحذف</button>
                <button class="lst-act-i" type="button" (click)="confirmId.set('')">إلغاء</button>
              } @else {
                <button class="lst-act-i danger ico" type="button" (click)="confirmId.set(m.id)" aria-label="حذف" title="حذف"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6.5 7 7.6 20h8.8L17.5 7" /></svg></button>
              }
            </div>
          </article>
        }

        @if (!cfg.payMethods().length && !payForm()) {
          <div class="ds-empty">
            <b>مفيش طرق دفع لسه</b>
            ضيف فودافون كاش أو إنستاباي عشان العميل يعرف يحوّل فين في صفحة الدفع.
          </div>
        }
      </div>
    </div>
  `,
})
export class AdminPayments {
  readonly cfg = inject(AdminConfig);

  readonly busy = signal(false);
  readonly msg = signal('');
  readonly payForm = signal(false);
  readonly editId = signal('');
  readonly kind = signal<'vodafone' | 'instapay'>('vodafone');
  readonly value = signal('');
  readonly holder = signal('');
  readonly title = signal('');
  readonly confirmId = signal('');

  constructor() {
    this.cfg.load();
  }

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  kindLabel(k: string) {
    return k === 'instapay' ? 'إنستاباي' : 'فودافون كاش';
  }

  setKind(v: string) {
    this.kind.set(v === 'instapay' ? 'instapay' : 'vodafone');
  }

  open() {
    this.editId.set('');
    this.kind.set('vodafone');
    this.value.set('');
    this.holder.set('');
    this.title.set('');
    this.msg.set('');
    this.payForm.set(true);
  }

  close() {
    this.payForm.set(false);
    this.editId.set('');
    this.value.set('');
    this.holder.set('');
    this.title.set('');
    this.msg.set('');
  }

  edit(m: PayMethod) {
    this.editId.set(m.id);
    this.kind.set(m.kind);
    this.value.set(m.value);
    this.holder.set(m.holder ?? '');
    this.title.set(m.title ?? '');
    this.msg.set('');
    this.payForm.set(true);
  }

  async save() {
    const kind = this.kind();
    const raw = this.value().trim().replace(/[\s-]/g, '');
    if (!raw) {
      this.msg.set(kind === 'vodafone' ? 'اكتب رقم المحفظة' : 'اكتب عنوان إنستاباي');
      return;
    }
    if (kind === 'vodafone' && !/^01\d{9}$/.test(raw)) {
      this.msg.set('رقم المحفظة لازم 11 رقم ويبدأ بـ 01');
      return;
    }
    if (kind === 'instapay' && raw.length < 4) {
      this.msg.set('اكتب عنوان إنستاباي صح، مثال: name@instapay');
      return;
    }
    this.busy.set(true);
    const body = { kind, value: raw, holder: this.holder().trim(), title: this.title().trim() };
    const e = this.editId() ? await this.cfg.updatePayMethod(this.editId(), body) : await this.cfg.addPayMethod(body);
    this.busy.set(false);
    if (e) {
      this.msg.set(e);
      return;
    }
    this.close();
  }

  async toggle(m: PayMethod) {
    await this.cfg.updatePayMethod(m.id, { active: !m.active });
  }

  async del(m: PayMethod) {
    this.confirmId.set('');
    await this.cfg.deletePayMethod(m.id);
  }
}
