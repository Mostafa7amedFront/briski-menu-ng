import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Header } from '../ui/header';
import { Cart } from '../core/cart';
import { Store } from '../core/store';
import { egp, n } from '../core/format';
import { checkCoupon, discountFor, placeOrder } from '../core/orders';
import { attachReceipt, putReceipt } from '../core/receipts';

type Pay = { id: string; label: string; hint: string; wallet: string; kind: 'cod' | 'vodafone' | 'instapay' };

@Component({
  selector: 'app-checkout',
  imports: [Header],
  template: `
    <app-header title="إتمام الطلب" back="/cart" />
    <div class="sec first">
      <h3>بيانات التوصيل</h3>
      <label class="fld">
        الاسم
        <input [value]="name()" (input)="name.set(val($event))" autocomplete="name" placeholder="اسمك" />
        @if (tried() && err().name) { <span class="err">{{ err().name }}</span> }
      </label>
      <label class="fld">
        رقم الموبايل
        <input [value]="phone()" (input)="phone.set(val($event))" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="01XXXXXXXXX" />
        @if (tried() && err().phone) { <span class="err">{{ err().phone }}</span> }
      </label>
      <label class="fld">
        العنوان
        <textarea [value]="address()" (input)="address.set(val($event))" rows="2" placeholder="الشارع، رقم العمارة، الدور، علامة مميزة"></textarea>
        @if (tried() && err().address) { <span class="err">{{ err().address }}</span> }
      </label>
      <div class="loc-wrap">
        <button type="button" class="loc-btn" (click)="locate()" [disabled]="locating()">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z" />
            <circle cx="12" cy="10" r="2.6" />
          </svg>
          <span>{{ locating() ? 'بندوّر على موقعك…' : 'حدد موقعي' }}</span>
        </button>
        @if (locMsg()) {
          <span class="loc-hint" [class.bad]="locErr()">{{ locMsg() }}</span>
        }
      </div>
      <label class="fld last">
        ملاحظات (اختياري)
        <textarea [value]="notes()" (input)="notes.set(val($event))" rows="2" placeholder="أي حاجة تحب تقولها للمندوب"></textarea>
      </label>
    </div>

    <div class="sec">
      <h3>طريقة الدفع</h3>
      @for (p of pays(); track p.id) {
        <button type="button" class="pay" [attr.aria-checked]="pay() === p.id" (click)="pay.set(p.id)">
          <i></i>
          <span>{{ p.label }}<small>{{ p.hint }}</small></span>
        </button>
        @if (pay() === p.id && p.wallet) {
          <div class="wallet">
            <div class="wallet-row">
              <span class="wallet-l">حوّل على</span>
              <b class="wallet-num" dir="ltr">{{ p.wallet }}</b>
              <button
                type="button"
                class="wallet-cp"
                [class.done]="copied() === p.wallet"
                (click)="copy(p.wallet)"
                [attr.aria-label]="copied() === p.wallet ? 'اتنسخ' : 'انسخ الرقم'"
              >
                @if (copied() === p.wallet) {
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                } @else {
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6.5A2.5 2.5 0 0 0 4 5.5v6A2.5 2.5 0 0 0 6.5 14" /></svg>
                }
              </button>
              @if (isLink(p.wallet)) {
                <a class="wallet-open" [href]="p.wallet" target="_blank" rel="noopener">افتح</a>
              }
            </div>

            <label class="wallet-up" [class.filled]="!!receiptFile()">
              <input type="file" accept="image/*" capture="environment" hidden (change)="pickReceipt($event)" />
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 16V4" /><path d="m7.5 8.5 4.5-4.5 4.5 4.5" /><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
              </svg>
              <span class="wallet-up-t">{{ receiptFile()?.name || 'ارفع صورة الإيصال' }}</span>
              <em class="wallet-up-o">{{ receiptFile() ? 'تغيير' : 'مطلوب' }}</em>
            </label>

            @if (receiptFile()) {
              <div class="wallet-prev">
                <div class="img-x-wrap wide">
                  <a class="img-open" [href]="receiptUrl()" target="_blank" rel="noopener" aria-label="افتح صورة الإيصال بحجمها الكامل">
                    <img [src]="receiptUrl()" alt="الإيصال" />
                  </a>
                  <button type="button" class="img-x" (click)="clearReceipt()" aria-label="شيل صورة الإيصال" title="شيل صورة الإيصال"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6 6 18" /></svg></button>
                </div>
              </div>
              <label class="wallet-amt">
                <span>المبلغ اللي حوّلته</span>
                <input dir="ltr" inputmode="decimal" [value]="rcpAmount()" (input)="rcpAmount.set(val($event))" />
              </label>
            }
            @if (tried() && err().receipt) { <span class="wallet-err">{{ err().receipt }}</span> }
            @if (receiptErr()) { <span class="wallet-err">{{ receiptErr() }}</span> }
            <input
              class="wallet-ref"
              dir="ltr"
              inputmode="text"
              [value]="ref()"
              (input)="ref.set(val($event))"
              placeholder="رقم عملية التحويل (اختياري)"
            />
          </div>
        }
      }
    </div>

    <div class="sec">
      <h3>كود الخصم</h3>
      <div class="x-coupon">
        <input
          [value]="code()"
          (input)="code.set(val($event).toUpperCase())"
          placeholder="لو معاك كود خصم اكتبه هنا"
          dir="ltr"
          [disabled]="!!applied()"
        />
        @if (applied()) {
          <button type="button" class="x-btn ghost" (click)="clearCoupon()">إلغاء</button>
        } @else {
          <button type="button" class="x-btn" (click)="applyCoupon()" [disabled]="busyCoupon() || !code().trim()">
            {{ busyCoupon() ? 'بنتحقق…' : 'تطبيق' }}
          </button>
        }
      </div>
      @if (couponMsg()) {
        <p class="x-line" [class.ok]="!!applied()" [class.bad]="!applied()">{{ couponMsg() }}</p>
      }
    </div>

    <div class="sec">
      <div class="row"><span>المجموع</span><span>{{ price(cart.subtotal()) }}</span></div>
      @if (discount() > 0) {
        <div class="row x-disc"><span>خصم ({{ applied()?.code }})</span><span>-{{ price(discount()) }}</span></div>
      }
      <div class="row"><span>رسوم التوصيل</span><span>{{ price(cart.delivery()) }}</span></div>
      <div class="row t"><span>الإجمالي</span><span>{{ price(total()) }}</span></div>
    </div>

    @if (sendError()) {
      <p class="x-line bad">{{ sendError() }}</p>
    }
    <button type="button" class="bar" (click)="confirm()" [disabled]="sending()">
      <span>{{ sending() ? 'بنبعت الطلب…' : 'تأكيد الطلب' }}</span>
      <b>{{ price(total()) }}</b>
    </button>
  `,
})
export class CheckoutPage {
  readonly cart = inject(Cart);
  private readonly store = inject(Store);
  /** رسالة واضحة للعميل بدل نص الخطأ الإنجليزي من قاعدة البيانات. */
  private humanError(raw?: string | null): string {
    const e = String(raw || '');
    if (/network|fetch|timeout|abort/i.test(e)) return 'النت فصل. اتأكد من الاتصال وجرّب تاني.';
    if (/duplicate|unique|already/i.test(e)) return 'الطلب ده اتسجل قبل كده. بص في «طلباتي».';
    if (/foreign key|violates|syntax|column|relation/i.test(e)) return 'حصلت مشكلة عندنا وإحنا بنسجل الطلب. جرّب تاني بعد شوية، ولو كملت كلمنا.';
    return 'الطلب مابعتش. جرّب تاني، ولو المشكلة كملت كلمنا.';
  }

  private readonly router = inject(Router);

  readonly name = signal('');
  readonly phone = signal('');
  readonly address = signal('');
  readonly locating = signal(false);
  readonly geoLat = signal<number | null>(null);
  readonly geoLng = signal<number | null>(null);
  readonly locMsg = signal('');
  readonly locErr = signal(false);
  readonly notes = signal('');
  readonly pay = signal<string>('cod');
  readonly ref = signal('');
  readonly copied = signal('');
  readonly receiptFile = signal<File | null>(null);
  readonly receiptUrl = signal('');
  readonly receiptErr = signal('');
  readonly rcpAmount = signal('');
  private readonly placedId = signal<string | null>(null);
  private readonly placedPath = signal<string | null>(null);
  readonly tried = signal(false);
  readonly sending = signal(false);
  readonly sendError = signal('');

  readonly code = signal('');
  readonly applied = signal<{ code: string; type: 'percent' | 'fixed'; value: number } | null>(null);
  readonly couponMsg = signal('');
  readonly busyCoupon = signal(false);

  price = egp;
  num = n;

  /** طرق الدفع وأرقام المحافظ كلها من إعدادات المطعم في الداتابيز. */
  readonly pays = computed<Pay[]>(() => {
    const out: Pay[] = [{ id: 'cod', label: 'دفع عند الاستلام', hint: 'كاش للمندوب وقت التسليم', wallet: '', kind: 'cod' }];
    for (const m of this.store.activePayments()) {
      const v = (m.value || '').trim();
      if (!v) continue;
      const label = m.kind === 'instapay' ? 'إنستاباي' : 'فودافون كاش';
      const bits = [m.holder, m.title].filter((x) => !!x && String(x).trim() !== '').join(' · ');
      out.push({ id: m.id, label, hint: bits || 'حوّل المبلغ وابعت إيصال التحويل', wallet: v, kind: m.kind });
    }
    return out;
  });

  readonly discount = computed(() => {
    const a = this.applied();
    return a ? discountFor(this.cart.subtotal(), a) : 0;
  });
  readonly total = computed(() => Math.max(0, this.cart.subtotal() - this.discount()) + this.cart.delivery());

  constructor() {
    // المنيو لازم يكون محمّل قبل ما نحسب السلة، وإلا الطلب بيرجع لصفحة السلة غلط
    Promise.all([this.store.loadMenu(), this.store.loadSettings()]).then(() => {
      if (!this.cart.count()) this.router.navigateByUrl('/cart');
    });
  }

  private readonly cleanPhone = computed(() =>
    this.phone()
      .replace(/[\s-]/g, '')
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  );

  readonly err = computed(() => {
    // الإيصال مطلوب للتحويلات (إنستاباي / فودافون كاش) بس، والدفع عند الاستلام زي ما هو
    const m = this.pays().find((p) => p.id === this.pay());
    const needsReceipt = !!m?.wallet && !this.receiptFile();
    return {
      name: this.name().trim().length < 2 ? 'اكتب اسمك' : '',
      phone: /^01[0125]\d{8}$/.test(this.cleanPhone()) ? '' : 'اكتب رقم موبايل صحيح من 11 رقم',
      address: this.address().trim().length < 6 ? 'اكتب العنوان بالتفصيل' : '',
      receipt: needsReceipt ? 'ارفع صورة إيصال التحويل عشان نكمّل الطلب' : '',
    };
  });

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  pickReceipt(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0] ?? null;
    this.receiptErr.set('');
    if (f && !f.type.startsWith('image/')) {
      this.receiptErr.set('الملف لازم يكون صورة');
      return;
    }
    if (!f) return;
    if (f.size > 6 * 1024 * 1024) {
      this.receiptErr.set('الصورة كبيرة (أكبر من 6 ميجا). صوّرها تاني بجودة أقل.');
      return;
    }
    const old = this.receiptUrl();
    if (old) URL.revokeObjectURL(old);
    this.receiptUrl.set(URL.createObjectURL(f));
    this.receiptFile.set(f);
    if (!this.rcpAmount().trim()) this.rcpAmount.set(String(Math.round(this.total())));
  }

  clearReceipt() {
    const old = this.receiptUrl();
    if (old) URL.revokeObjectURL(old);
    this.receiptUrl.set('');
    this.receiptFile.set(null);
  }

  isLink(v: string): boolean {
    return /^https?:\/\//i.test((v || '').trim());
  }

  async copy(v: string) {
    const txt = (v || '').trim();
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(txt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* ignore */
      }
      ta.remove();
    }
    this.copied.set(txt);
    setTimeout(() => this.copied.set(''), 2000);
  }

  async applyCoupon() {
    const c = this.code().trim();
    if (!c) return;
    this.busyCoupon.set(true);
    this.couponMsg.set('');
    const r = await checkCoupon(c, this.cart.subtotal());
    this.busyCoupon.set(false);
    if (r.ok) {
      this.applied.set({ code: r.code, type: r.type, value: Number(r.value) });
      this.couponMsg.set(
        r.type === 'percent'
          ? `اتطبق كود ${r.code}: خصم ${n(r.value)}٪`
          : `اتطبق كود ${r.code}: خصم ${n(r.value)} ج.م`
      );
    } else {
      this.applied.set(null);
      this.couponMsg.set(r.error || 'الكود مش شغال');
    }
  }

  clearCoupon() {
    this.applied.set(null);
    this.couponMsg.set('');
    this.code.set('');
  }

  async confirm() {
    this.tried.set(true);
    const e = this.err();
    if (e.name || e.phone || e.address || e.receipt) return;
    if (this.sending()) return;
    this.sending.set(true);
    this.sendError.set('');
    this.receiptErr.set('');
    const method = this.pays().find((p) => p.id === this.pay()) ?? this.pays()[0];

    // الطلب اتعمل قبل كده والمحتاج بس ربط الإيصال — مانعملش طلب تاني
    if (this.placedId() && this.placedPath()) {
      const amt = Number(this.rcpAmount().replace(/[^\d.]/g, ''));
      const err = await attachReceipt(this.placedId()!, this.placedPath()!, Number.isFinite(amt) && amt > 0 ? amt : this.total());
      this.sending.set(false);
      if (err) {
        this.receiptErr.set('الإيصال مارتبطش بالطلب. جرّب تاني.');
        return;
      }
      const id = this.placedId()!;
      this.cart.clear();
      this.router.navigate(['/done', id], { replaceUrl: true });
      return;
    }

    // 1) لو فيه إيصال: بنرفعه الأول. لو فشل، الطلب مابيتعملش خالص.
    const file = this.receiptFile();
    const wantsReceipt = !!file && !!method.wallet;
    let path: string | null = null;
    if (wantsReceipt) {
      const up = await putReceipt(file!);
      if (up.error || !up.path) {
        this.sending.set(false);
        this.receiptErr.set('الإيصال مارفعش: ' + (up.error || 'حاول تاني'));
        return;
      }
      path = up.path;
    }

    // 2) بنعمل الطلب
    const r = await placeOrder({
      name: this.name().trim(),
      phone: this.cleanPhone(),
      address: this.address().trim(),
      notes: this.notes().trim(),
      method: method.kind,
      payLabel: method.label,
      payDest: method.wallet ? method.label + ' · ' + method.wallet : method.label,
      paymentRef: method.wallet ? this.ref().trim() : '',
      lines: this.cart.lines().map((l) => ({ name: l.name, q: l.q, price: l.price, contents: l.contents })),
      subtotal: this.cart.subtotal(),
      delivery: this.cart.delivery(),
      discount: this.discount(),
      total: this.total(),
      coupon: this.applied()?.code ?? null,
      lat: this.geoLat() ?? undefined,
      lng: this.geoLng() ?? undefined,
    });
    if (r.error || !r.order) {
      this.sending.set(false);
      this.sendError.set(this.humanError(r.error));
      return;
    }

    // 3) بنربط الإيصال بالطلب. لو الربط فشل، الطلب موجود خلاص فبنربط بس عند المحاولة الجاية
    if (path) {
      const amt = Number(this.rcpAmount().replace(/[^\d.]/g, ''));
      const err = await attachReceipt(r.order.id, path, Number.isFinite(amt) && amt > 0 ? amt : this.total());
      if (err) {
        this.placedId.set(r.order.id);
        this.placedPath.set(path);
        this.sending.set(false);
        this.receiptErr.set('الإيصال مارتبطش بالطلب. جرّب تاني.');
        return;
      }
    }
    this.sending.set(false);
    this.cart.clear();
    this.router.navigate(['/done', r.order.id], { replaceUrl: true });
  }
  /** تحديد الموقع: بيجيب الإحداثيات، بيحوّلها لعنوان، وبيحط اللينك في العنوان. لو المستخدم رفض، بيكتب بنفسه. */
  async locate(): Promise<void> {
    if (this.locating()) return;
    this.locErr.set(false);
    this.locMsg.set('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.locErr.set(true);
      this.locMsg.set('جهازك مش بيدعم تحديد الموقع. اكتب العنوان بنفسك.');
      return;
    }
    this.locating.set(true);
    try {
      const pos = await new Promise<GeolocationPosition>((ok, no) =>
        navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 })
      );
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      this.geoLat.set(lat);
      this.geoLng.set(lon);
      let place = '';
      try {
        const r = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=ar`
        );
        const j = await r.json();
        const a = j && j.address ? j.address : {};
        const bits = [
          a.house_number,
          a.road || a.pedestrian || a.footway || a.neighbourhood,
          a.suburb || a.city_district || a.village,
          a.city || a.town || a.state,
        ].filter(Boolean);
        place = bits.join('، ');
      } catch {
        place = '';
      }
      const pin = `https://maps.google.com/?q=${lat.toFixed(6)},${lon.toFixed(6)}`;
      const typed = this.address().trim();
      const geoLine = (place ? place + ' — ' : '') + 'لوكيشن: ' + pin;
      this.address.set(typed ? typed + '\n' + geoLine : geoLine);
      this.locMsg.set('جبنالك العنوان من موقعك. زوّد رقم العمارة والدور لو ناقصين.');
    } catch (e: unknown) {
      const code = (e as { code?: number } | null)?.code;
      this.locErr.set(true);
      this.locMsg.set(
        code === 1
          ? 'الموقع مقفول للتطبيق. افتح صلاحية الموقع من إعدادات المتصفح وحدد موقعي تاني، أو اكتب العنوان بنفسك.'
          : 'مقدرناش نجيب موقعك دلوقتي. اكتب العنوان بنفسك وكمّل عادي.'
      );
    } finally {
      this.locating.set(false);
    }
  }

}
