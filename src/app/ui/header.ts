
import { Component, computed, inject, input, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Cart } from '../core/cart';
import { Store } from '../core/store';
import { n } from '../core/format';

@Component({
  selector: 'app-header',
  imports: [RouterLink],
  template: `
    <header class="hd">
      <div class="hd-top">
        @if (back()) {
          <button type="button" class="hd-back" (click)="goBack()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="22" height="22"><path d="M9 6l6 6-6 6"/></svg> رجوع</button>
        } @else {
          <img class="hd-logo" src="img/logo.jpg" alt="بريسكي" />
        }
        @if (title()) {
          <h1 class="hd-title">{{ title() }}</h1>
        } @else {
          <span class="hd-sp"></span>
        }
        <a routerLink="/cart" class="hd-ic" aria-label="السلة">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="22" height="22"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 11.5a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 7H6"/></svg>
          @if (cart.count() > 0) {
            <span class="badge">{{ num(cart.count()) }}</span>
          }
        </a>
      </div>
      @if (!title()) {
        <div class="chips">
          <span>{{ res().address }}</span>
          <span>{{ res().hours }}</span>
        </div>
        @if (searchable()) {
          <label class="search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>
            <input [value]="q()" (input)="onInput($event)" placeholder="دور على ساندوتش أو وجبة..." />
          </label>
        }
      }
    </header>
  `,
})
export class Header {
  readonly cart = inject(Cart);
  private readonly router = inject(Router);
  readonly title = input('');
  readonly back = input('');
  readonly searchable = input(false);
  readonly q = input('');
  readonly qChange = output<string>();
  private readonly store = inject(Store);
  readonly res = computed(() => ({
    address: this.store.mainBranch().address,
    hours: this.store.settings().hours,
  }));
  num = n;

  onInput(e: Event) {
    this.qChange.emit((e.target as HTMLInputElement).value);
  }

  goBack() {
    this.router.navigateByUrl(this.back() || '/');
  }
}
