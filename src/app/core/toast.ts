import { Injectable, signal } from '@angular/core';

/** رسالة قصيرة بتظهر فوق الشاشة وبتختفي لوحدها. */
@Injectable({ providedIn: 'root' })
export class Toast {
  readonly msg = signal('');
  private timer?: ReturnType<typeof setTimeout>;

  show(text: string, ms = 1600) {
    this.msg.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.msg.set(''), ms);
  }
}
