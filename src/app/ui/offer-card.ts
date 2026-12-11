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
      <div class="ocard-img">
        <img [src]="img()" [alt]="bundle().title" loading="lazy" />
        <span class="ocard-tag">عرض</span>
        @if (saving() > 0) {
          <span class="ocard-save">وفّر {{ price(saving()) }}</span>
        }
      </div>
      <div class="ocard-body">
        <h3>{{ bundle().title }}</h3>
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
