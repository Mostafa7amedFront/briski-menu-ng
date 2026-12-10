
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { ItemRow } from '../ui/item-row';
import { CartBar } from '../ui/cart-bar';
import { CATEGORIES } from '../core/menu';

@Component({
  selector: 'app-category',
  imports: [RouterLink, Header, ItemRow, CartBar],
  template: `
    @if (cat(); as c) {
      <app-header [title]="c.label" back="/" />
      <nav class="tabs" aria-label="الأقسام">
        @for (x of cats; track x.id) {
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
  readonly id = input('');
  readonly cats = CATEGORIES;
  readonly cat = computed(() => CATEGORIES.find((c) => c.id === this.id()) ?? CATEGORIES[0]);
}
