import { Component, input } from '@angular/core';

/**
 * سكيلتون بنفس شكل الكارت الحقيقي: بلوك صورة + سطر عنوان + سطر سعر + زرار.
 * عشان الصفحة ما تنطش لما البيانات توصل.
 */
@Component({
  selector: 'app-skeleton',
  template: `
    @switch (kind()) {
      @case ('row') {
        <div class="sk-row">
          <div class="sk sk-th"></div>
          <div class="sk-lines">
            <div class="sk sk-l1"></div>
            <div class="sk sk-l2"></div>
            <div class="sk sk-l3"></div>
          </div>
          <div class="sk sk-btn"></div>
        </div>
      }
      @case ('pop') {
        <div class="sk-pop">
          <div class="sk sk-img"></div>
          <div class="sk sk-l1"></div>
          <div class="sk sk-l2"></div>
          <div class="sk sk-btn wide"></div>
        </div>
      }
      @case ('stat') {
        <div class="x-stat">
          <div class="sk sk-circle"></div>
          <div class="sk sk-l2"></div>
          <div class="sk sk-l3"></div>
          <div class="sk sk-l1 big"></div>
        </div>
      }
      @default {
        <div class="sk sk-line"></div>
      }
    }
  `,
})
export class Skeleton {
  readonly kind = input<'row' | 'pop' | 'stat' | 'line'>('row');
}
