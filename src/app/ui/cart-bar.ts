
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Cart } from '../core/cart';
import { egp, n } from '../core/format';

@Component({
  selector: 'app-cart-bar',
  template: `
    <button type="button" class="bar" [disabled]="!cart.count()" (click)="go()">
      <span>عرض السلة</span>
      <b>{{ cart.count() ? num(cart.count()) + ' عناصر • ' + price(cart.subtotal()) : 'السلة فاضية' }}</b>
    </button>
  `,
})
export class CartBar {
  readonly cart = inject(Cart);
  private readonly router = inject(Router);
  num = n;
  price = egp;
  go() {
    this.router.navigateByUrl('/cart');
  }
}
