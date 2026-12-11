
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Cart } from '../core/cart';
import { Offer } from '../core/menu';
import { egp, n } from '../core/format';

@Component({
  selector: 'app-offer-banner',
  imports: [RouterLink],
  template: `
    <div class="ob">
      @if (o().image) {
        <img class="ob-img" [src]="o().image" [alt]="o().title" loading="lazy" />
      }
      <div class="ob-body">
        <span class="ob-tag">{{ o().tag }}</span>
        <h4>{{ o().title }}</h4>
        <p class="ob-cont">{{ o().contents }}</p>
        <div class="ob-foot">
          <b class="ob-price">{{ o().priceNote }}</b>
          <a class="ob-cta" [routerLink]="o().to || '/menu'">اطلب العرض</a>
        </div>
      </div>
    </div>
  `,
})
export class OfferBanner {
  readonly o = input.required<Offer>();
  readonly cart = inject(Cart);
  price = egp;
  num = n;
}
