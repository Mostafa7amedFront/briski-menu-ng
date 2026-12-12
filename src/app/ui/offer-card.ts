import { Component, computed, inject, input, signal } from '@angular/core';
import { Bundle } from '../core/menu';
import { Store } from '../core/store';
import { Cart } from '../core/cart';
import { egp, n } from '../core/format';
import { Qty } from './qty';

/** كارت العرض الواحد — مستخدم في الصفحة الرئيسية وفي صفحة العروض. */
@Component({
  selector: 'app-offer-card',
  imports: [Qty],
  template: `
    <article class="ocard">
      <div class="ocard-starwrap">
        <svg class="ocard-burst" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M100.0 2.0 L107.99 12.77 L120.38 3.05 L123.62 14.39 L139.86 6.15 L138.22 17.58 L157.6 11.17 L151.15 22.18 L172.83 17.88 L161.84 27.99 L184.87 26.0 L169.83 34.77 L193.2 35.17 L174.77 42.22 L197.46 44.98 L176.44 50.0 L197.46 55.02 L174.77 57.78 L193.2 64.83 L169.83 65.23 L184.87 74.0 L161.84 72.01 L172.83 82.12 L151.15 77.82 L157.6 88.83 L138.22 82.42 L139.86 93.85 L123.62 85.61 L120.38 96.95 L107.99 87.23 L100.0 98.0 L92.01 87.23 L79.62 96.95 L76.38 85.61 L60.14 93.85 L61.78 82.42 L42.4 88.83 L48.85 77.82 L27.17 82.12 L38.16 72.01 L15.13 74.0 L30.17 65.23 L6.8 64.83 L25.23 57.78 L2.54 55.02 L23.56 50.0 L2.54 44.98 L25.23 42.22 L6.8 35.17 L30.17 34.77 L15.13 26.0 L38.16 27.99 L27.17 17.88 L48.85 22.18 L42.4 11.17 L61.78 17.58 L60.14 6.15 L76.38 14.39 L79.62 3.05 L92.01 12.77 Z" />
        </svg>
        <h3 class="ocard-star-name">{{ bundle().title }}</h3>
      </div>
      <div class="ocard-body">
        <p class="ocard-items">{{ itemsText() }}</p>
        <div class="ocard-foot">
          <div class="ocard-price">
            <b>{{ price(bundle().price) }}</b>
            @if (saving() > 0) {
              <s>{{ price(oldTotal()) }}</s>
            }
          </div>
          <app-qty [id]="'b-' + bundle().id" />
        </div>
      </div>
    </article>
  `,
})
export class OfferCard {
  readonly bundle = input.required<Bundle>();
  private readonly cart = inject(Cart);
  readonly added = signal(false);
  private readonly store = inject(Store);

  private byName(name: string) {
    return this.store.products().find((p) => p.name === name);
  }

  price = egp;

  readonly img = computed(
    () => this.bundle().image || this.byName(this.bundle().items[0]?.name ?? '')?.image || 'img/placeholder.jpg'
  );

  readonly oldTotal = computed(() =>
    this.bundle().items.reduce((s, it) => s + (this.byName(it.name)?.price || 0) * it.q, 0)
  );

  readonly saving = computed(() => Math.max(0, this.oldTotal() - this.bundle().price));

  readonly itemsText = computed(() =>
    this.bundle()
      .items.map((it) => `${n(it.q)} ${it.name}`)
      .join(' + ')
  );

  order() {
    this.cart.addBundle(this.bundle().id);
    this.added.set(true);
    setTimeout(() => this.added.set(false), 1800);
  }
}
