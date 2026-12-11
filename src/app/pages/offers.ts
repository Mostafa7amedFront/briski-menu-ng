import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { CartBar } from '../ui/cart-bar';
import { OfferCard } from '../ui/offer-card';
import { Store } from '../core/store';
import { Bundle } from '../core/menu';

/** صفحة العروض: بتقرأ من جدول offers في الداتابيز، مش من كود ثابت. */
@Component({
  selector: 'app-offers',
  imports: [RouterLink, Header, CartBar, OfferCard],
  template: `
    <app-header title="العروض" back="/" />
    <div class="h2-row"><h2>العروض والخصومات</h2></div>

    <div class="off-wrap">
    @if (bundles().length) {
      <div class="ocard-list">
        @for (b of bundles(); track b.id) {
          <app-offer-card [bundle]="b" />
        }
      </div>
    } @else {
      <div class="ds-empty">
        <b>مفيش عروض دلوقتي</b>
        <span>تابعنا، بننزل عروض جديدة على طول.</span>
      </div>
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
  private readonly store = inject(Store);

  readonly bundles = computed<Bundle[]>(() =>
    this.store.activeOffers().map((o) => ({
      id: o.id,
      title: o.title,
      desc: o.desc,
      items: o.items ?? [],
      price: o.price,
      image: o.image,
    }))
  );

  constructor() {
    void this.store.loadSettings();
  }
}
