
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { CartBar } from '../ui/cart-bar';
import { OfferBanner } from '../ui/offer-banner';
import { OFFERS } from '../core/menu';

@Component({
  selector: 'app-offers',
  imports: [RouterLink, Header, CartBar, OfferBanner],
  template: `
    <app-header title="العروض" back="/" />
    <div class="h2-row"><h2>عروض بريسكي</h2></div>
    <div class="banners flat">
      @for (o of offers; track o.id) {
        <app-offer-banner [o]="o" />
      }
    </div>
    <div class="h2-row">
      <h2>المنيو كله</h2>
      <a class="all" routerLink="/menu">افتح ›</a>
    </div>
    <app-cart-bar />
  `,
})
export class OffersPage {
  readonly offers = OFFERS;
}
