import { Component, computed, inject, input, signal } from '@angular/core';
import { Bundle } from '../core/menu';
import { Store } from '../core/store';
import { Cart } from '../core/cart';
import { n } from '../core/format';
import { Qty } from './qty';

/** كارت العرض الواحد — مستخدم في الصفحة الرئيسية وفي صفحة العروض. */
@Component({
  selector: 'app-offer-card',
  imports: [Qty],
  template: `
    <article class="ocard">
      <div class="ocard-band"><img src="img/logo-white.png" alt="بريسكي" /></div>
      <div class="ocard-mid">
        <span class="ocard-kicker">عرض بريسكي</span>
        <div class="ocard-rule" aria-hidden="true"></div>
        <h3 class="ocard-hero">{{ bundle().title }}</h3>
        <div class="ocard-rule" aria-hidden="true"></div>
        <p class="ocard-items">{{ itemsText() }}</p>
        <div class="ocard-price">
          <b>{{ num(bundle().price) }}</b>
          <span class="ocard-cur">جنيه</span>
          @if (saving() > 0) {
            <s class="ocard-old">بدل {{ num(oldTotal()) }} جنيه</s>
          }
        </div>
      </div>
      <div class="ocard-foot">
        <app-qty [id]="'b-' + bundle().id" />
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

  num = n;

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
