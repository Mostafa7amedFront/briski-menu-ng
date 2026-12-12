import { Component, input } from '@angular/core';
import { n } from '../core/format';

/** السعر: الرقم، وبعده «ج.م» بخط أصغر شوية على نفس السطر */
@Component({
  selector: 'app-money',
  template: `<span class="mv">{{ txt() }}</span
    ><i class="mu">ج.م</i>`,
})
export class Money {
  readonly v = input.required<number | string | null | undefined>();

  txt(): string {
    return n(Math.round(Number(this.v()) || 0));
  }
}
