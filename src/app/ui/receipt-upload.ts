import { Component, input, output, signal } from '@angular/core';
import { supabase } from '../core/supabase';

/**
 * رفع إيصال التحويل لطلب دفع إلكتروني (فودافون كاش / إنستاباي).
 * الملف بيروح على storage bucket اسمه receipts، وبعدين بينربط بالطلب
 * من خلال دالة attach_receipt عشان الأنانيموس مش مسموح له يعدّل الطلبات.
 */
@Component({
  selector: 'app-receipt-upload',
  template: `
    <div class="rcp">
      <b>ابعت إيصال التحويل</b>
      <p>حوّلت المبلغ؟ ارفع صورة الإيصال وهنراجعه ونأكد الطلب.</p>

      <label class="rcp-f">
        <input type="file" accept="image/*" (change)="pick($event)" hidden />
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" width="18" height="18"><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3h16v-3" /></svg>
        <span>{{ file() ? file()!.name : 'اختار صورة الإيصال' }}</span>
      </label>

      <label class="rcp-a">
        <span>المبلغ اللي حوّلته</span>
        <input inputmode="decimal" dir="ltr" [value]="amount()" (input)="amount.set(v($event))" />
      </label>

      @if (err()) {
        <p class="rcp-e">{{ err() }}</p>
      }
      @if (done()) {
        <p class="rcp-ok">وصلنا الإيصال، هنراجعه ونأكد الطلب.</p>
      } @else {
        <button type="button" class="x-btn wide" [disabled]="!file() || busy()" (click)="send()">
          {{ busy() ? 'بنرفع…' : 'ابعت الإيصال' }}
        </button>
      }
    </div>
  `,
})
export class ReceiptUpload {
  readonly orderId = input.required<string>();
  readonly total = input<number>(0);
  readonly sent = output<void>();

  readonly file = signal<File | null>(null);
  readonly amount = signal('');
  readonly busy = signal(false);
  readonly done = signal(false);
  readonly err = signal('');

  constructor() {
    setTimeout(() => this.amount.set(this.total() ? String(this.total()) : ''));
  }

  v(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  pick(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0] ?? null;
    this.file.set(f);
    this.err.set('');
    this.done.set(false);
  }

  async send() {
    const f = this.file();
    if (!f || !supabase) return;
    this.busy.set(true);
    this.err.set('');
    const ext = (f.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${this.orderId()}/${Date.now()}.${ext}`;
    const up = await supabase.storage.from('receipts').upload(path, f, { contentType: f.type || 'image/jpeg' });
    if (up.error) {
      this.busy.set(false);
      this.err.set('الرفع مافيش: ' + up.error.message);
      return;
    }
    const amount = Number(this.amount().replace(/[^\d.]/g, ''));
    const { data, error } = await supabase.rpc('attach_receipt', {
      p_order: this.orderId(),
      p_path: path,
      p_amount: Number.isFinite(amount) && amount > 0 ? amount : null,
    });
    this.busy.set(false);
    if (error || data === false) {
      this.err.set('مقدرناش نربط الإيصال بالطلب. جرّب تاني أو كلمنا.');
      return;
    }
    this.done.set(true);
    this.sent.emit();
  }
}
