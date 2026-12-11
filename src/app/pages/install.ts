import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-install-page',
  imports: [RouterLink],
  template: `
    <div class="ins2">
      <header class="ins2-hd">
        <img src="img/logo.jpg" alt="بريسكي" />
      </header>

      <section class="ins2-hero">
        <img class="ins2-shot" src="img/install-hero.png" alt="" />
        <h1>بريسكي على موبايلك</h1>
        <p class="ins2-sub">أيقونة على الشاشة الرئيسية، تفتح على المنيو على طول.</p>
      </section>

      <div class="ins2-card">
        @if (installed()) {
          <div class="ins2-ok">التطبيق متثبت على الجهاز ده</div>
          <a class="adm-btn primary block ins2-go" routerLink="/">افتح المنيو</a>
        } @else if (canInstall()) {
          <button type="button" class="adm-btn primary block ins2-go" (click)="install()">ثبّت التطبيق</button>
          <div class="ins2-steps">
            <div class="ins2-step"><b>أندرويد</b><span>من قائمة المتصفح (⋮) اختار «تثبيت التطبيق»</span></div>
            <div class="ins2-step"><b>آيفون</b><span>من زر المشاركة في سفاري اختار «إضافة إلى الشاشة الرئيسية»</span></div>
          </div>
        } @else {
          <div class="ins2-steps">
            <div class="ins2-step"><b>أندرويد</b><span>من قائمة المتصفح (⋮) اختار «تثبيت التطبيق»</span></div>
            <div class="ins2-step"><b>آيفون</b><span>من زر المشاركة في سفاري اختار «إضافة إلى الشاشة الرئيسية»</span></div>
          </div>
        }
        <p class="ins2-note">نسخة ويب من بريسكي، مش تطبيق من جوجل بلاي ولا آب ستور</p>
      </div>

      <a class="ins2-site" routerLink="/">أو اطلب من الموقع عادي</a>
    </div>
  `,
})
export class InstallPage {
  readonly canInstall = signal(false);
  readonly installed = signal(
    window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true
  );
  private deferred: { prompt: () => void; userChoice: Promise<unknown> } | null = null;

  constructor() {
    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault();
      this.deferred = e as unknown as { prompt: () => void; userChoice: Promise<unknown> };
      this.canInstall.set(true);
    });
    window.addEventListener('appinstalled', () => {
      this.deferred = null;
      this.canInstall.set(false);
      this.installed.set(true);
    });
  }

  async install() {
    if (!this.deferred) return;
    this.deferred.prompt();
    await this.deferred.userChoice;
    this.deferred = null;
    this.canInstall.set(false);
  }
}
