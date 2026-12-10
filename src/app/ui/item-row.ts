
import { Component, input } from '@angular/core';
import { Item } from '../core/menu';
import { egp } from '../core/format';
import { Qty } from './qty';

@Component({
  selector: 'app-item-row',
  imports: [Qty],
  template: `
    <div class="it">
      @if (item().image) {
        <img class="th" [src]="item().image" [alt]="item().name" loading="lazy" />
      } @else {
        <div class="th th0"><img src="img/logo.jpg" alt="" /></div>
      }
      <div class="nm">
        <b>{{ item().name }}</b>
        @if (item().desc) {
          <small>{{ item().desc }}</small>
        }
        <span class="pr">{{ price(item().price) }}</span>
      </div>
      <app-qty [id]="item().id" />
    </div>
  `,
})
export class ItemRow {
  readonly item = input.required<Item>();
  price = egp;
}
