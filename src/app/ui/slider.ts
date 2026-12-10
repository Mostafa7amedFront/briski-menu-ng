
import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SLIDES } from '../core/menu';

@Component({
  selector: 'app-slider',
  imports: [RouterLink],
  template: `
    <div class="slider-wrap">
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
  `,
})
export class Slider {
  readonly slides = SLIDES;
  readonly i = signal(0);
  private readonly track = viewChild<ElementRef<HTMLDivElement>>('track');

  constructor() {
    const t = setInterval(() => {
      const el = this.track()?.nativeElement;
      if (!el) return;
      this.go((this.i() + 1) % this.slides.length);
    }, 4500);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }

  go(k: number) {
    const el = this.track()?.nativeElement;
    if (el) el.scrollTo({ left: k * el.clientWidth, behavior: 'smooth' });
  }

  onScroll() {
    const el = this.track()?.nativeElement;
    if (!el) return;
    this.i.set(Math.min(this.slides.length - 1, Math.round(el.scrollLeft / Math.max(1, el.clientWidth))));
  }
}
