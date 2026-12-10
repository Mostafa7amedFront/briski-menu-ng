
import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { OfferBanner } from '../ui/offer-banner';
import { ItemRow } from '../ui/item-row';
import { Qty } from '../ui/qty';
import { CartBar } from '../ui/cart-bar';
import { CATEGORIES, OFFERS, POPULAR } from '../core/menu';
import { egp } from '../core/format';

@Component({
  selector: 'app-home',
  imports: [RouterLink, Header, OfferBanner, ItemRow, Qty, CartBar],
  template: `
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
      <div class="h2-row">
        <h2>عروض بريسكي</h2>
        <a class="all" routerLink="/offers">الكل ›</a>
      </div>
      <div class="banners">
        @for (o of offers; track o.id) {
          <app-offer-banner [o]="o" />
        }
      </div>

      <div class="h2-row">
        <h2>الأكثر طلبًا</h2>
        <a class="all" routerLink="/menu">الكل ›</a>
      </div>
      <div class="pop">
        @for (p of popular; track p.id) {
          <div class="popcard">
            <a class="popimg" [routerLink]="'/c/' + p.cat">
              @if (p.image) {
                <img [src]="p.image" [alt]="p.name" loading="lazy" />
              } @else {
                <img class="poplogo" src="img/logo.jpg" alt="" />
              }
            </a>
            <b>{{ p.name }}</b>
            <span class="pr">{{ price(p.price) }}</span>
            <app-qty [id]="p.id" />
          </div>
        }
      </div>

      <app-cart-bar />
    }
  `,
})
export class HomePage {
  readonly q = signal('');
  readonly popular = POPULAR;
  readonly offers = OFFERS;
  private readonly all = CATEGORIES.flatMap((c) => c.items);
  readonly results = computed(() => {
    const t = this.q().trim();
    return t ? this.all.filter((i) => i.name.includes(t)) : [];
  });
  price = egp;
}
