
import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { egp, n } from '../core/format';

@Component({
  selector: 'app-done',
  imports: [RouterLink, Header],
  template: `
    <app-header title="تم الطلب" />
    <div class="ok">
      <div class="ok-c">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="40" height="40"><path d="M5 13l4 4L19 7"/></svg>
      </div>
      <h2>طلبك اتسجل</h2>
      @if (order) {
        <p>رقم الطلب {{ order.no }}</p>
        <p>هنكلمك على <span class="iso" dir="ltr">{{ order.phone }}</span> لتأكيد الطلب.</p>
      }
    </div>
    @if (order) {
      <div class="sec">
        <h3>طلبك</h3>
        @for (l of order.lines; track l.name) {
          <div class="row"><span>{{ num(l.q) }} × {{ l.name }}</span><span>{{ price(l.price * l.q) }}</span></div>
        }
        <div class="row sep"><span>الدفع</span><span>{{ order.pay }}</span></div>
        <div class="row"><span>العنوان</span><span class="addr">{{ order.address }}</span></div>
        <div class="row t"><span>الإجمالي</span><span>{{ price(order.total) }}</span></div>
      </div>
    }
    <a routerLink="/" class="bar">اطلب حاجة تانية</a>
    <p class="demo">النسخة دي واجهة تصميم، الطلب بيتسجل على الموبايل بس ومش بيتبعت للمطعم لسه.</p>
  `,
})
export class DonePage {
  readonly order = readOrder();
  private readonly router = inject(Router);
  num = n;
  price = egp;
}

function readOrder(): any {
  try {
    return JSON.parse(sessionStorage.getItem('briski-order') || 'null');
  } catch {
    return null;
  }
}
