
import { Component, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Header } from '../ui/header';
import { CartBar } from '../ui/cart-bar';
import { RESTAURANT } from '../core/menu';

@Component({
  selector: 'app-contact',
  imports: [Header, CartBar],
  template: `
    <app-header title="اتصل بينا" back="/" />
    <div class="sec first">
      <h3>العنوان</h3>
      <div class="row"><span>الفرع</span><span class="addr">{{ res.address }}</span></div>
      <div class="row"><span>المواعيد</span><span class="addr">{{ res.hours }}</span></div>
    </div>
    <div class="sec">
      <h3>أرقام الدليفري</h3>
      @for (p of res.phones; track p) {
        <a class="call" [href]="'tel:' + p"><span class="ic" aria-hidden="true">☎</span> <span dir="ltr">{{ p }}</span></a>
      }
    </div>
    <div class="sec">
      <h3>مكاننا على الخريطة</h3>
      <div class="map">
        <iframe title="مكان بريسكي" [src]="mapUrl" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
      </div>
    </div>
    <app-cart-bar />
  `,
})
export class ContactPage {
  readonly res = RESTAURANT;
  private readonly san = inject(DomSanitizer);
  readonly mapUrl: SafeResourceUrl = this.san.bypassSecurityTrustResourceUrl(
    'https://maps.google.com/maps?q=' + encodeURIComponent(RESTAURANT.address) + '&z=14&hl=ar&output=embed'
  );
}
