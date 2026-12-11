import { Component, computed, effect, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { BottomNav } from './ui/bottom-nav';
import { ToastHost } from './ui/toast-host';
import { Store } from './core/store';
import { AdminAuth } from './admin/admin-auth';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, BottomNav, ToastHost],
  template: `
    @if (!ready()) {
      <div class="boot">
        <img src="img/logo.jpg" alt="بريسكي" />
        <span>{{ bootName() }}</span>
      </div>
    } @else if (isStaff()) {
      <!-- شاشات الموظفين (أدمن/كاشير/دليفري) ليها تخطيطها لوحدها: مفيش إطار الموقع ولا شريط التنقل -->
      <router-outlet />
    } @else {
      <div class="app">
        <router-outlet />
      </div>
      @if (!isInstall()) {
        <app-bottom-nav />
      }
    }
    <app-toast />
  `,
})
export class App {
  private readonly router = inject(Router);
  /** مش بنرسم أي حاجة قبل أول تنقّل: عشان ما يبانش شكل الموقع لحظة */
  readonly ready = signal(false);
  readonly bootName = signal(
    (document.documentElement.getAttribute('data-role') || 'site') === 'cashier'
      ? 'بريسكي كاشير'
      : (document.documentElement.getAttribute('data-role') || 'site') === 'courier'
        ? 'بريسكي دليفري'
        : 'بريسكي',
  );
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** اللوحة بتاخد العرض كله، وشريط التنقل السفلي بتاع الموقع مش بيظهر جواها. */
  readonly isAdmin = computed(() => this.url().startsWith('/admin'));
  /** كل شاشات الموظفين: تخطيط مستقل تمامًا عن الموقع */
  readonly isStaff = computed(() => {
    const u = this.url();
    return u.startsWith('/admin') || u.startsWith('/courier') || u.startsWith('/cashier');
  });
  /** صفحة التثبيت بتقف لوحدها من غير شريط التنقل */
  readonly isInstall = computed(() => this.url().startsWith('/install'));

  private readonly doc = inject(DOCUMENT);

  constructor() {
    inject(Store).loadAll();

    // أول ما أول تنقّل يوصل، بنشيل شاشة الانتظار
    effect(() => {
      this.url();
      if (!this.ready()) setTimeout(() => this.ready.set(true), 0);
    });

    /* اللوحة ليها مانيفست وأيقونة لوحدها، عشان تتثبت كتطبيق منفصل
       على موبايل صاحب المطعم، والموقع يرجع لمانيفسته في باقي الصفحات. */
    effect(() => {
      const admin = this.isAdmin();
      const man = this.doc.querySelector('link[rel="manifest"]');
      if (man) man.setAttribute('href', manifestFor(this.url()));
      const apple = this.doc.querySelector('link[rel="apple-touch-icon"]');
      if (apple)
        apple.setAttribute('href', admin ? 'img/admin-192.png' : 'img/apple-touch-icon.png');
    });

    /* لو التطبيق مفتوح من الأيقونة اللي على الشاشة (مش من المتصفح) وصاحب
       المطعم مسجّل دخول، بيفتح على اللوحة على طول. */
    const auth = inject(AdminAuth);
    const fromIcon =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    let done = false;
    effect(() => {
      if (done || !auth.ready() || !auth.in() || !fromIcon) return;
      done = true;
      if (this.router.url === '/' || this.router.url === '') this.router.navigateByUrl('/admin');
    });
  }
}

/** مانيفست كل دور: عشان كل تطبيق يتثبت على شاشته هو */
export function manifestFor(url: string): string {
  if (url.startsWith('/cashier')) return 'manifest-cashier.webmanifest';
  if (url.startsWith('/courier')) return 'manifest-courier.webmanifest';
  if (url.startsWith('/admin')) return 'manifest-admin.webmanifest';
  return 'manifest.webmanifest';
}
