
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { Slider } from '../ui/slider';
import { ItemRow } from '../ui/item-row';
import { Qty } from '../ui/qty';
import { CartBar } from '../ui/cart-bar';
import { Skeleton } from '../ui/skeleton';
import { LoadingPage } from '../ui/loading-page';
import { Bundle } from '../core/menu';
import { OfferCard } from '../ui/offer-card';
import { Store } from '../core/store';
import { egp } from '../core/format';

@Component({
  selector: 'app-home',
  imports: [RouterLink, Header, Slider, ItemRow, Qty, CartBar, Skeleton, LoadingPage, OfferCard],
  template: `
    @if (loading()) {
      <app-loading-page note="بنجهّز منيو بريسكي…" />
    } @else {
    <app-header [searchable]="true" [q]="q()" (qChange)="q.set($event)" />
    @if (q().trim()) {
      <div class="list top">
        @for (i of results(); track i.id) {
          <app-item-row [item]="i" />
        } @empty {
          <div class="empty">مفيش نتيجة لـ «{{ q().trim() }}»</div>
        }
      </div>
    } @else {
      <app-slider />

      @if (cats().length) {
        <nav class="cat-strip only-dsk" aria-label="أقسام المنيو">
          @for (c of cats(); track c.id) {
            <a class="cat-tile" [routerLink]="'/c/' + c.id">
              @if (c.cover) {
                <img [src]="c.cover" alt="" loading="lazy" />
              } @else {
                <span class="cat-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" width="22" height="22"><path d="M4 11h16a8 8 0 0 1-16 0Z" /><path d="M12 3v1M8 5.5 8.6 6M16 5.5 15.4 6" /></svg>
                </span>
              }
              <span class="cat-txt">
                <b>{{ c.label }}</b>
                <small>{{ c.items.length }} صنف</small>
              </span>
              <svg class="cat-go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M15 6l-6 6 6 6" /></svg>
            </a>
          }
        </nav>
      }

      <div class="h2-row">
        <h2>الأكثر طلبًا</h2>
        <a class="all" routerLink="/menu">الكل ›</a>
      </div>
      @if (failed()) {
        <div class="x-retry">
          <p>المنيو ماجاش من السيرفر. اتأكد من النت وجرّب تاني.</p>
          <button type="button" class="x-btn" (click)="retry()">جرّب تاني</button>
        </div>
      }
      <div class="pop">
        @for (p of popular(); track p.id) {
          <div class="popcard">
            <a class="popimg" [routerLink]="'/c/' + p.cat">
              @if (p.image) {
                <img [src]="p.image" [alt]="p.name" loading="lazy" />
              } @else {
                <img class="pop-ph" src="img/placeholder.jpg" [alt]="p.name" loading="lazy" />
                <span class="pop-tile only-dsk" aria-hidden="true">{{ p.name.charAt(0) }}</span>
              }
            </a>
            <div class="pop-body">
              <b class="pop-name">{{ p.name }}</b>
              <div class="pop-foot">
                <span class="pop-pr">
                  <span class="pop-price">{{ price(p.price) }}</span>
                  @if (p.discountPct) { <span class="x-badge">-{{ p.discountPct }}%</span> }
                </span>
                <span class="pop-qty"><app-qty [id]="p.id" /></span>
              </div>
            </div>
          </div>
        }
      </div>

      <div class="h2-row">
        <h2>العروض والخصومات</h2>
        <a class="all" routerLink="/offers">الكل ›</a>
      </div>
      @if (bundles().length) {
        <div class="off-wrap">
          <div class="ocard-list">
            @for (b of bundles(); track b.id) {
              <app-offer-card [bundle]="b" />
            }
          </div>
        </div>
      }
      <app-cart-bar />
    }
    }
  `,
})
export class HomePage {
  private readonly store = inject(Store);

  constructor() {
    void this.store.loadMenu();
    void this.store.loadSettings();
  }
  readonly q = signal('');
  readonly popular = computed(() => this.store.products().slice(0, 6));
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
  readonly loading = this.store.loading;
  readonly failed = this.store.failed;
  readonly cats = this.store.cats;
  readonly results = computed(() => {
    const t = this.q().trim();
    const all = this.store.products();
    return t ? all.filter((i) => i.name.includes(t)) : [];
  });

  retry() {
    this.store.loadMenu(true);
  }
  price = egp;
}
