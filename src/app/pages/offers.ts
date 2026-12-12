import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { CartBar } from '../ui/cart-bar';
import { Store } from '../core/store';
import { Cart } from '../core/cart';
import { Toast } from '../core/toast';
import { Bundle } from '../core/menu';
import { n } from '../core/format';

/** صفحة العروض: بنفس لغة شيت «عروض بريسكي» — عنوان، صفوف مفصولة بخطوط دهبي، فوتر. */
@Component({
  selector: 'app-offers',
  imports: [RouterLink, Header, CartBar],
  template: `
    <app-header title="العروض" back="/" />

    <div class="off-wrap">
      <section class="osheet">
        <img class="osheet-logo" src="img/logo-white.png" alt="بريسكي" />
        <h2 class="osheet-title">عروض بريسكي</h2>
        @if (bundles().length) {
          <p class="osheet-sub">{{ sub() }}</p>

          <div class="osheet-rows">
            @for (b of bundles(); track b.id) {
              <button type="button" class="orow" (click)="add(b)">
                <span class="orow-main">
                  <b class="orow-name">{{ b.title }}</b>
                  <span class="orow-items">{{ itemsText(b) }}</span>
                </span>
                <span class="orow-price">
                  <span class="orow-now">
                    <b>{{ num(b.price) }}</b>
                    <span class="orow-cur">جنيه</span>
                  </span>
                  @if (oldTotal(b) > b.price) {
                    <s class="orow-old">بدل {{ num(oldTotal(b)) }}</s>
                  }
                </span>
              </button>
            }
          </div>

          <p class="osheet-foot">اطلب من الموقع أو التطبيق · briski-eg.vercel.app</p>
        } @else {
          <div class="ds-empty">
            <b>مفيش عروض دلوقتي</b>
            <span>تابعنا، بننزل عروض جديدة على طول.</span>
          </div>
        }
      </section>

      <div class="h2-row">
        <h2>المنيو كله</h2>
        <a class="all" routerLink="/menu">افتح ›</a>
      </div>
    </div>
    <app-cart-bar />
  `,
})
export class OffersPage {
  private readonly store = inject(Store);
  private readonly cart = inject(Cart);
  private readonly toast = inject(Toast);

  num = n;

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

  readonly sub = computed(() => {
    const c = this.bundles().length;
    const what = c === 1 ? 'عرض واحد' : c === 2 ? 'عرضين' : 'ثلاث عروض';
    return `${what} على الأكل · لحد ما الكمية تخلص`;
  });

  itemsText(b: Bundle): string {
    return b.items.map((it) => `${n(it.q)} ${it.name}`).join(' + ');
  }

  private byName(name: string) {
    return this.store.products().find((p) => p.name === name);
  }

  oldTotal(b: Bundle): number {
    return b.items.reduce((s, it) => s + (this.byName(it.name)?.price || 0) * it.q, 0);
  }

  add(b: Bundle) {
    this.cart.addBundle(b.id);
    this.toast.show('اتضاف للسلة');
  }

  constructor() {
    void this.store.loadSettings();
  }
}
