

import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { Slider } from '../ui/slider';
import { ItemRow } from '../ui/item-row';
import { Qty } from '../ui/qty';
import { CartBar } from '../ui/cart-bar';
import { CATEGORIES, OFFERS, POPULAR } from '../core/menu';
import { egp } from '../core/format';


@Component({
  selector: 'app-home',
  imports: [RouterLink, Header, Slider, ItemRow, Qty, CartBar],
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
      <app-slider />


      <div class="h2-row">
