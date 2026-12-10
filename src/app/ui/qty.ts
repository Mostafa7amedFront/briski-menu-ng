
import { Component, inject, input } from '@angular/core';
import { Cart } from '../core/cart';
import { n } from '../core/format';

@Component({
  selector: 'app-qty',
  template: `
    @if (cart.of(id()) === 0) {
      <button type="button" class="add" aria-label="ضيف" (click)="cart.change(id(), 1)">+</button>
    } @else {
      <div class="qty">
        <button type="button" aria-label="زوّد" (click)="cart.change(id(), 1)">+</button>
        <span>{{ num(cart.of(id())) }}</span>
        <button type="button" aria-label="قلّل" (click)="cart.change(id(), -1)">−</button>
      </div>
    }
  `,
})
export class Qty {
  readonly cart = inject(Cart);
  readonly id = input.required<string>();
  num = n;
}
