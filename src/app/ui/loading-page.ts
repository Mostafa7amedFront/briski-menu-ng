import { Component, input } from '@angular/core';
import { Wordmark } from './wordmark';

/**
 * شاشة تحميل بهوية بريسكي: خلفية عنابي، اسم المطعم بيتكتب بأنيميشن،
 * وشريط ذهبي بيتحرك تحت. مش سبينر ومش بلوكات فاضية.
 */
@Component({
  selector: 'app-loading-page',
  imports: [Wordmark],
  template: `
    <div class="ldp">
      <div class="ldp-glow"></div>
      <div class="ldp-mid">
        <app-wordmark [size]="64" />
        <div class="ldp-bar"><i></i></div>
        <p class="ldp-note">{{ note() }}</p>
      </div>
      <div class="ldp-foot">
        <span>المنوفية - تلا</span>
        <span class="ldp-dot"></span>
        <span>توصيل لكل تلا</span>
      </div>
    </div>
  `,
})
export class LoadingPage {
  readonly note = input('بنجهّز المنيو…');
}
