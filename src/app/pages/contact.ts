
import { waHref } from '../core/phone';
import { Component, computed, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Header } from '../ui/header';
import { CartBar } from '../ui/cart-bar';
import { Store } from '../core/store';

@Component({
  selector: 'app-contact',
  imports: [Header, CartBar],
  template: `
    <app-header title="اتصل بينا" back="/" />
    <div class="sec first">
      <h3>العنوان</h3>
      @for (b of branches(); track b.id) {
        <div class="row"><span>{{ b.label }}</span><span class="addr">{{ b.address }}</span></div>
      }
      <div class="row"><span>المواعيد</span><span class="addr">{{ hours() }}</span></div>
    </div>
    <div class="sec">
      <h3>أرقام التواصل معنا</h3>
      @for (p of phones(); track p.id) {
        <div class="ph-line">
          <span class="ph-line-t">
            @if (p.label) { <b>{{ p.label }}</b> }
            <span dir="ltr">{{ p.phone }}</span>
          </span>
          @if (p.call || p.whatsapp) {
            <span class="ph-line-a">
              @if (p.call) {
                <a class="ph-ic" [href]="'tel:' + p.phone" [attr.aria-label]="'اتصال ' + p.phone">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.6 3.5h2.2l1.5 3.7-1.9 1.4a12.3 12.3 0 0 0 5.5 5.5l1.4-1.9 3.7 1.5v2.2a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" /></svg>
                </a>
              }
              @if (p.whatsapp) {
                <a class="ph-ic wa" [href]="wa(p.phone)" target="_blank" rel="noopener" [attr.aria-label]="'واتساب ' + p.phone">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.16 8.16 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.98-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.48c-.16 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.16 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.22-.17-.47-.29Z" /></svg>
                </a>
              }
            </span>
          }
        </div>
      }
      @if (!phones().length) { <p class="x-muted">الأرقام هتظهر هنا أول ما تتضاف من الإعدادات.</p> }
    </div>
    <div class="sec">
      <h3>مكاننا على الخريطة</h3>
      <div class="map">
        <iframe title="مكان بريسكي" [src]="mapUrl()" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
      </div>
    </div>
    <app-cart-bar />
  `,
})
export class ContactPage {
  private readonly store = inject(Store);
  private readonly san = inject(DomSanitizer);
  readonly branches = this.store.branches;
  readonly phones = this.store.phones;
  readonly hours = computed(() => this.store.settings().hours);
  wa = waHref;
  readonly mapUrl = computed<SafeResourceUrl>(() => {
    const b = this.store.mainBranch();
    const q = b.address || this.store.settings().name;
    return this.san.bypassSecurityTrustResourceUrl(
      'https://maps.google.com/maps?q=' + encodeURIComponent(q) + '&z=14&hl=ar&output=embed'
    );
  });
}
