
import { Component, signal } from '@angular/core';
import { Wordmark } from './wordmark';

/** شاشة البداية: اللوجو بيتكتب ببطء وبعدها الموقع بيفتح. */
@Component({
  selector: 'app-intro',
  imports: [Wordmark],
  template: `
    @if (show()) {
      <div class="intro" [class.out]="done()" aria-hidden="true">
        <app-wordmark [size]="150" [dur]="1.7" animKey="intro" />
      </div>
    }
  `,
})
export class Intro {
  readonly show = signal(true);
  readonly done = signal(false);

  constructor() {
    const reduce =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      this.show.set(false);
      return;
    }
    setTimeout(() => this.done.set(true), 2100);
    setTimeout(() => this.show.set(false), 2650);
  }
}
