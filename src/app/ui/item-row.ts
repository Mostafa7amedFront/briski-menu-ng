
import { Component, computed, input } from '@angular/core';
import { Item } from '../core/menu';
import { egp } from '../core/format';
import { Qty } from './qty';

@Component({
  selector: 'app-item-row',
  imports: [Qty],
  template: `
    <div class="it" [class.no-pic]="!item().image">
      @if (item().image) {
        <img class="th" [src]="item().image" [alt]="item().name" loading="lazy" />
      } @else {
        <img class="th ph-img" src="img/placeholder-light.png" alt="" loading="lazy" />
        <span class="th ph-tile" aria-hidden="true">{{ initial() }}</span>
      }
      <div class="nm">
        <b>{{ item().name }}</b>
        @if (item().desc) {
          <small>{{ item().desc }}</small>
        }
        <span class="pr">
          @if (item().oldPrice) { <s>{{ price(item().oldPrice!) }}</s> }
          {{ price(item().price) }}
          @if (item().discountPct) { <span class="x-badge inline">-{{ item().discountPct }}%</span> }
        </span>
      </div>
      <app-qty [id]="item().id" />
    </div>
  `,
})
export class ItemRow {
  readonly item = input.required<Item>();
  /** أول حرف من اسم الصنف: بيتعرض بدل الصورة على الديسكتوب لو مفيش صورة */
  readonly initial = computed(() => (this.item().name || '؟').trim().charAt(0));
  price = egp;
}
