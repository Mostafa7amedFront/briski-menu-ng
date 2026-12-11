
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Cart } from '../core/cart';
import { egp, n, pl } from '../core/format';

@Component({
  selector: 'app-cart-bar',
  template: `
    <button type="button" class="bar" [disabled]="!cart.count()" (click)="go()">
      @if (cart.count()) {
        <span>عرض السلة</span>
        <b>{{ num(cart.count()) }} {{ pl(cart.count(), 'عنصر', 'عنصرين', 'عناصر', 'عنصر') }} • {{ price(cart.subtotal()) }}</b>
      } @else {
        <span>السلة فاضية</span>
        <b>اختار من المنيو</b>
      }
    </button>
  `,
})
export class CartBar {
  readonly cart = inject(Cart);
  private readonly router = inject(Router);
  num = n;
  pl = pl;
  price = egp;
  go() {
    this.router.navigateByUrl('/cart');
  }
}
