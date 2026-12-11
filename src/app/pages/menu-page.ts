
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { ItemRow } from '../ui/item-row';
import { CartBar } from '../ui/cart-bar';
import { Skeleton } from '../ui/skeleton';
import { LoadingPage } from '../ui/loading-page';
import { Store } from '../core/store';

@Component({
  selector: 'app-menu-page',
  imports: [RouterLink, Header, ItemRow, CartBar, Skeleton, LoadingPage],
  template: `
    @if (loading()) {
      <app-loading-page note="بنجهّز المنيو…" />
    } @else {
    <app-header title="المنيو" back="/" />
    <nav class="tabs" aria-label="الأقسام">
      <button type="button" class="tab" [attr.aria-current]="cat() === 'all' ? 'page' : null" (click)="cat.set('all')">الكل</button>
      @for (c of cats(); track c.id) {
        <button type="button" class="tab" [attr.aria-current]="cat() === c.id ? 'page' : null" (click)="cat.set(c.id)">
          {{ c.label }}
        </button>
      }
    </nav>
    @if (failed()) {
      <div class="x-retry">
        <p>المنيو ماجاش من السيرفر.</p>
        <button type="button" class="x-btn" (click)="retry()">جرّب تاني</button>
      </div>
    }
    @for (c of shown(); track c.id) {
      <div class="h2-row">
        <h2>{{ c.label }}</h2>
        <a class="all" [routerLink]="'/c/' + c.id">افتح ›</a>
      </div>
      @if (c.note) {
        <div class="note">{{ c.note }}</div>
      }
      <div class="list">
        @for (i of c.items; track i.id) {
          <app-item-row [item]="i" />
        }
      </div>
    }
    <app-cart-bar />
    }
  `,
})
export class MenuPage {
  private readonly store = inject(Store);
  readonly cats = this.store.cats;
  readonly loading = this.store.loading;
  readonly failed = this.store.failed;
  readonly cat = signal('all');
  readonly shown = computed(() => {
    const all = this.store.cats();
    return this.cat() === 'all' ? all : all.filter((c) => c.id === this.cat());
  });

  retry() {
    this.store.loadMenu(true);
  }
}
