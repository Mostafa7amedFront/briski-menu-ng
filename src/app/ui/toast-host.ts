import { Component, inject } from '@angular/core';
import { Toast } from '../core/toast';

@Component({
  selector: 'app-toast',
  template: `
    <div class="toast" [class.on]="toast.msg() !== ''" role="status" aria-live="polite">
      @if (toast.msg()) {
        <span class="toast-dot"></span>{{ toast.msg() }}
      }
    </div>
  `,
})
export class ToastHost {
  readonly toast = inject(Toast);
}
