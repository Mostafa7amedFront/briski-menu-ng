
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { ItemRow } from '../ui/item-row';
import { CartBar } from '../ui/cart-bar';
import { Skeleton } from '../ui/skeleton';
import { LoadingPage } from '../ui/loading-page';
import { Store } from '../core/store';

@Component({
  selector: 'app-category',
  imports: [RouterLink, Header, ItemRow, CartBar, Skeleton, LoadingPage],
  template: `
    @if (loading()) {
      <app-loading-page note="بنجهّز القسم…" />
    } @else if (failed()) {
      <app-header title="المنيو" back="/" />
      <div class="x-retry">
        <p>القسم ده ماجاش من السيرفر.</p>
        <button type="button" class="x-btn" (click)="retry()">جرّب تاني</button>
      </div>
    } @else if (cat(); as c) {
      <app-header [title]="c.label" back="/" />
      <nav class="tabs" aria-label="الأقسام">
        @for (x of cats(); track x.id) {
          <a class="tab" [routerLink]="'/c/' + x.id" [attr.aria-current]="x.id === c.id ? 'page' : null">{{ x.label }}</a>
        }
      </nav>
      @if (c.note) {
        <div class="note">{{ c.note }}</div>
      }
      <div class="list">
        @for (i of c.items; track i.id) {
          <app-item-row [item]="i" />
        }
      </div>
      <app-cart-bar />
    }
  `,
})
export class CategoryPage {
  private readonly store = inject(Store);
  readonly id = input('');
  readonly cats = this.store.cats;
  readonly loading = this.store.loading;
  readonly failed = this.store.failed;
  readonly cat = computed(() => this.store.cats().find((c) => c.id === this.id()) ?? this.store.cats()[0]);

  retry() {
    this.store.loadMenu(true);
  }
}
