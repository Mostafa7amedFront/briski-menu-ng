
import { Component, computed, input } from '@angular/core';

/** أول مرة بس بتشتغل الأنيميشن في الجلسة. */
const played = new Set<string>();
let uid = 0;

@Component({
  selector: 'app-wordmark',
  styles: [`
    :host{display:block}
    .wm{display:block;height:56px;width:auto;overflow:visible}
    .wm text{font-family:'Cairo',system-ui,-apple-system,'Segoe UI',sans-serif;fill:#fff}
    .wm-ar{font-size:44px;font-weight:900;letter-spacing:-.5px}
    .wm-en{font-size:12.5px;font-weight:800;letter-spacing:3px}
    .wm-dots path{fill:#F2A71B;transform-box:fill-box;transform-origin:center}
    .wm-wipe{transform-box:view-box;transform-origin:100% 0}
    .wm-anim .wm-wipe{animation:wmWrite var(--wm-dur,.85s) cubic-bezier(.3,.85,.25,1) both}
    .wm-anim .wm-dots path{animation:wmDot calc(var(--wm-dur,.85s)*.53) cubic-bezier(.2,1.3,.35,1) both}
    .wm-anim .wm-dots path:nth-child(1){animation-delay:calc(var(--wm-dur,.85s)*.73)}
    .wm-anim .wm-dots path:nth-child(2){animation-delay:calc(var(--wm-dur,.85s)*.87)}
    .wm-anim .wm-dots path:nth-child(3){animation-delay:calc(var(--wm-dur,.85s)*1.01)}
    @keyframes wmWrite{from{transform:scaleX(0)}to{transform:scaleX(1)}}
    @keyframes wmDot{from{opacity:0;transform:scale(.2)}to{opacity:1;transform:scale(1)}}
    @media (prefers-reduced-motion: reduce){.wm-anim .wm-wipe,.wm-anim .wm-dots path{animation:none!important}}
  `],
  template: `
    <svg class="wm" [class.wm-anim]="anim()" [style.height.px]="size()" [style.--wm-dur]="dur() + 's'" viewBox="0 0 220 100" role="img" aria-label="بريسكي">
      <defs>
        <mask [attr.id]="maskId">
          <rect class="wm-wipe" x="0" y="0" width="220" height="100" fill="#fff" />
        </mask>
      </defs>
      <g [attr.mask]="'url(#' + maskId + ')'">
        <text class="wm-ar" x="110" y="52" text-anchor="middle">بريسكي</text>
        <text class="wm-en" x="110" y="78" text-anchor="middle">BRISKI</text>
      </g>
      <g class="wm-dots">
        <path d="M94 83 L99.5 88.5 L94 94 L88.5 88.5 Z" />
        <path d="M110 83 L115.5 88.5 L110 94 L104.5 88.5 Z" />
        <path d="M126 83 L131.5 88.5 L126 94 L120.5 88.5 Z" />
      </g>
    </svg>
  `,
})
export class Wordmark {
  readonly animate = input(true);
  readonly animKey = input('default');
  readonly size = input(56);
  readonly dur = input(0.85);
  readonly maskId = `wm-mask-${++uid}`;
  readonly anim = computed(() => {
    const k = this.animKey();
    if (!this.animate() || played.has(k)) return false;
    played.add(k);
    return true;
  });
}
