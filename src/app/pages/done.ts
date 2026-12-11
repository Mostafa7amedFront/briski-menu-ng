import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Header } from '../ui/header';
import { egp, n } from '../core/format';
import { SavedOrder, liveOrder, savedOrder } from '../core/orders';

@Component({
  selector: 'app-done',
  imports: [RouterLink, Header],
  template: `
    <app-header title="تم الطلب" />
    <div class="ok">
      <div class="ok-c">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="40" height="40"><path d="M5 13l4 4L19 7"/></svg>
      </div>
      <h2>وصلنا طلبك</h2>
      @if (order()) {
        <p>رقم الطلب <b dir="ltr">{{ order()!.no }}</b></p>
        <p>هنكلمك على <span class="iso" dir="ltr">{{ order()!.phone }}</span> لتأكيد الطلب والوقت.</p>
      } @else {
        <p>لو الطلب اتعمل من الجهاز ده هتلاقيه في «طلباتي».</p>
      }
    </div>
    @if (order()) {
      <div class="sec">
        <h3>طلبك</h3>
        @for (l of order()!.lines; track l.name) {
          <div class="row"><span>{{ num(l.q) }} × {{ l.name }}</span><span>{{ price(l.price * l.q) }}</span></div>
        }
        @if (order()!.discount > 0) {
          <div class="row x-disc"><span>خصم{{ order()!.coupon ? ' (' + order()!.coupon + ')' : '' }}</span><span>-{{ price(order()!.discount) }}</span></div>
        }
        <div class="row sep"><span>الدفع</span><span>{{ order()!.pay }}</span></div>
        <div class="row"><span>العنوان</span><span class="addr">{{ order()!.address }}</span></div>
        <div class="row t"><span>الإجمالي</span><span>{{ price(order()!.total) }}</span></div>
      </div>
    }

    <a routerLink="/my-orders" class="bar">متابعة الطلب في «طلباتي»</a>
    <a routerLink="/" class="x-btn ghost wide">اطلب حاجة تانية</a>
  `,
})
export class DonePage {
  readonly order = signal<SavedOrder | null>(null);
  num = n;
  price = egp;

  constructor() {
    const route = inject(ActivatedRoute);
    const id = route.snapshot.paramMap.get('id');
    if (id) this.order.set(savedOrder(id) ?? null);
    if (id) {
      liveOrder(id).then((row) => {
        if (row) this.order.update((o) => (o ? { ...o, status: row.status, no: row.order_no ?? o.no } : o));
      });
    }
  }
}
