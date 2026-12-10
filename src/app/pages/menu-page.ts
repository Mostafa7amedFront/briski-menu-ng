
import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { ItemRow } from '../ui/item-row';
import { CartBar } from '../ui/cart-bar';
import { CATEGORIES } from '../core/menu';

@Component({
  selector: 'app-menu-page',
  imports: [RouterLink, Header, ItemRow, CartBar],
  template: `
    <app-header title="المنيو" back="/" />
    <nav class="tabs" aria-label="الأقسام">
      <button type="button" class="tab" [attr.aria-current]="cat() === 'all' ? 'page' : null" (click)="cat.set('all')">الكل</button>
      @for (c of cats; track c.id) {
        <button type="button" class="tab" [attr.aria-current]="cat() === c.id ? 'page' : null" (click)="cat.set(c.id)">
          {{ c.label }}
        </button>
      }
    </nav>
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
  `,
})
export class MenuPage {
  readonly cats = CATEGORIES;
  readonly cat = signal('all');
  readonly shown = computed(() => (this.cat() === 'all' ? CATEGORIES : CATEGORIES.filter((c) => c.id === this.cat())));
}
