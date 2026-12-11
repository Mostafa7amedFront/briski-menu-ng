
import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SLIDES } from '../core/menu';
import { Store } from '../core/store';
import { egp } from '../core/format';

@Component({
  selector: 'app-slider',
  imports: [RouterLink],
  template: `
    <!-- الموبايل: نفس الشريحة الأفقي زي ما هي -->
    <div class="slider-wrap only-mob">
      <div class="slider" #track (scroll)="onScroll()">
        @for (s of slides; track s.id) {
          <a class="slide" [routerLink]="s.to">
            <img [src]="s.image" alt="" />
            <div>
              <span class="tag">{{ s.tag }}</span>
              <h3>{{ s.title }}</h3>
              <p>{{ s.sub }}</p>
            </div>
          </a>
        }
      </div>
      <div class="dots">
        @for (s of slides; track s.id; let k = $index) {
          <button
            type="button"
            [class]="k === i() ? 'dot on' : 'dot'"
            [attr.aria-label]="'الشريحة ' + (k + 1)"
            (click)="go(k)"
          ></button>
        }
      </div>
    </div>

    <!-- الديسكتوب: بانر عريض: نص كبير على جنب وصورة على الجنب التاني -->
    <section class="hero-wide only-dsk" aria-roledescription="carousel" aria-label="عروض بريسكي">
      <div class="hw-frame">
        @for (s of slides; track s.id; let k = $index) {
          @if (k === i()) {
            <article class="hw-slide">
              <div class="hw-copy">
                <span class="hw-tag">{{ s.tag }}</span>
                <h2>{{ s.title }}</h2>
                <p>{{ s.sub }}</p>
                <div class="hw-cta">
                  <a class="hw-btn" [routerLink]="s.to">اطلب دلوقتي</a>
                  <a class="hw-btn ghost" routerLink="/menu">شوف المنيو كله</a>
                </div>
                <ul class="hw-chips">
                  <li>توصيل لكل تلا</li>
                  <li>رسوم التوصيل {{ price(store.deliveryFee()) }}</li>
                  <li>كاش · فودافون كاش · إنستاباي</li>
                </ul>
              </div>
              <div class="hw-art">
                <img [src]="s.image" [alt]="s.title" />
                <span class="hw-fade"></span>
              </div>
            </article>
          }
        }
        <button type="button" class="hw-arrow r" (click)="prev()" aria-label="السابق">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><path d="M9 6l6 6-6 6" /></svg>
        </button>
        <button type="button" class="hw-arrow l" (click)="next()" aria-label="التالي">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <div class="hw-dots">
          @for (s of slides; track s.id; let k = $index) {
            <button
              type="button"
              [class.on]="k === i()"
              [attr.aria-label]="'الشريحة ' + (k + 1)"
              (click)="go(k)"
            ></button>
          }
        </div>
      </div>
    </section>
  `,
})
export class Slider {
  readonly slides = SLIDES;
  readonly store = inject(Store);
  readonly i = signal(0);
  price = egp;
  private readonly track = viewChild<ElementRef<HTMLDivElement>>('track');

  constructor() {
    const t = setInterval(() => this.next(), 6000);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }

  next() {
    this.go((this.i() + 1) % this.slides.length);
  }

  prev() {
    this.go((this.i() + this.slides.length - 1) % this.slides.length);
  }

  go(k: number) {
    this.i.set(k);
    const el = this.track()?.nativeElement;
    // على الديسكتوب الشريط مخفي، فمفيش حاجة نعملها
    if (el && el.clientWidth > 0) el.scrollTo({ left: k * el.clientWidth, behavior: 'smooth' });
  }

  onScroll() {
    const el = this.track()?.nativeElement;
    if (!el) return;
    this.i.set(Math.min(this.slides.length - 1, Math.round(el.scrollLeft / Math.max(1, el.clientWidth))));
  }
}
