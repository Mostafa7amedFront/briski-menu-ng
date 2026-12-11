
import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { ItemRow } from '../ui/item-row';
import { Cart } from '../core/cart';
import { Store } from '../core/store';
import { egp } from '../core/format';

@Component({
  selector: 'app-cart-page',
  imports: [RouterLink, Header, ItemRow],
  template: `
    <app-header title="السلة" back="/" />
    @if (!cart.count()) {
      <div class="empty">
        <p>السلة فاضية لسه</p>
        <a routerLink="/" class="bar">ارجع للمنيو</a>
      </div>
    } @else {
      <div class="list top">
        @for (l of cart.lines(); track l.id) {
          <app-item-row [item]="l" />
        }
      </div>
      <div class="sec">
        <div class="row"><span>المجموع</span><span>{{ price(cart.subtotal()) }}</span></div>
        <div class="row"><span>رسوم التوصيل</span><span>{{ price(cart.delivery()) }}</span></div>
        <div class="row t"><span>الإجمالي</span><span>{{ price(cart.total()) }}</span></div>
      </div>
      <button type="button" class="bar" (click)="go()">
        <span>كمّل للدفع</span>
        <b>{{ price(cart.total()) }}</b>
      </button>
      <a routerLink="/" class="bar ghost">ضيف أصناف تانية</a>
    }
  `,
})
export class CartPage {
  private readonly store = inject(Store);

  constructor() {
    // عشان السلة تعرف تحل الأصناف من المنيو لو الصفحة اتفتحت مباشرة
    this.store.loadMenu();
  }

  readonly cart = inject(Cart);
  private readonly router = inject(Router);
  price = egp;
  go() {
    this.router.navigateByUrl('/checkout');
  }
}
