
import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Header } from '../ui/header';
import { Cart } from '../core/cart';
import { PAYMENTS } from '../core/menu';
import { egp } from '../core/format';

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
      <label class="fld last">
        ملاحظات (اختياري)
        <textarea [value]="notes()" (input)="notes.set(val($event))" rows="2" placeholder="أي حاجة تحب تقولها للمندوب"></textarea>
      </label>
    </div>
    <div class="sec">
      <h3>طريقة الدفع</h3>
      @for (p of pays; track p.id) {
        <button type="button" class="pay" [attr.aria-checked]="pay() === p.id" (click)="pay.set(p.id)">
          <i></i>
          <span>{{ p.label }}<small>{{ p.hint }}</small></span>
        </button>
        @if (pay() === p.id && p.wallet) {
          <div class="wallet">حوّل على: <b dir="ltr">{{ p.wallet }}</b></div>
        }
      }
    </div>
    <div class="sec">
      <div class="row"><span>المجموع</span><span>{{ price(cart.subtotal()) }}</span></div>
      <div class="row"><span>رسوم التوصيل</span><span>{{ price(cart.delivery()) }}</span></div>
      <div class="row t"><span>الإجمالي</span><span>{{ price(cart.total()) }}</span></div>
    </div>
    <button type="button" class="bar" (click)="confirm()">
      <span>تأكيد الطلب</span>
      <b>{{ price(cart.total()) }}</b>
    </button>
  `,
})
export class CheckoutPage {
  readonly cart = inject(Cart);
  private readonly router = inject(Router);
  readonly pays = PAYMENTS;
  readonly name = signal('');
  readonly phone = signal('');
  readonly address = signal('');
  readonly notes = signal('');
  readonly pay = signal<string>(PAYMENTS[0].id);
  readonly tried = signal(false);
  price = egp;

  constructor() {
    if (!this.cart.count()) this.router.navigateByUrl('/cart');
  }

  private readonly cleanPhone = computed(() =>
    this.phone()
      .replace(/[\s-]/g, '')
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  );

  readonly err = computed(() => ({
    name: this.name().trim().length < 2 ? 'اكتب اسمك' : '',
    phone: /^01[0125]\d{8}$/.test(this.cleanPhone()) ? '' : 'اكتب رقم موبايل صحيح من ١١ رقم',
    address: this.address().trim().length < 6 ? 'اكتب العنوان بالتفصيل' : '',
  }));

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  confirm() {
    this.tried.set(true);
    const e = this.err();
    if (e.name || e.phone || e.address) return;
    const method = this.pays.find((p) => p.id === this.pay())!;
    const order = {
      no: 'BR-' + (1000 + Math.floor(Math.random() * 9000)),
      name: this.name().trim(),
      phone: this.cleanPhone(),
      address: this.address().trim(),
      notes: this.notes().trim(),
      pay: method.label,
      lines: this.cart.lines().map((l) => ({ name: l.name, q: l.q, price: l.price })),
      subtotal: this.cart.subtotal(),
      delivery: this.cart.delivery(),
      total: this.cart.total(),
    };
    try {
      sessionStorage.setItem('briski-order', JSON.stringify(order));
    } catch {
      /* ignore */
    }
    this.cart.clear();
    this.router.navigateByUrl('/done', { replaceUrl: true });
  }
}
