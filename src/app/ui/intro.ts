
import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-intro',
  template: `
    <div class="intro" [class.out]="done()" aria-hidden="true">
      <div class="intro-in">
        <img class="intro-logo" src="img/logo.jpg" alt="بريسكي" />
        <div class="intro-dots"><i></i><i></i><i></i></div>
      </div>
    </div>
  `,
})
export class Intro {
  readonly done = signal(false);
  constructor() {
    setTimeout(() => this.done.set(true), 1500);
  }
}
