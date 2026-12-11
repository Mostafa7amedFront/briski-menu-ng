import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminAuth } from './admin-auth';
import { AdminData, AdminOrder } from './admin-data';
import { AdminLive } from '../core/realtime';
import { egp } from '../core/format';

const SEEN_KEY = 'briski-admin-seen';

@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="adm">
      <aside class="adm-side">
        <a class="adm-side-logo" routerLink="/admin">
          <img src="img/logo.jpg" alt="بريسكي" />
          <span>لوحة التحكم</span>
        </a>

        <nav class="adm-nav">
          @for (l of links; track l.to) {
            <a [routerLink]="l.to" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: l.exact }">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><path [attr.d]="l.icon" /></svg>
              <span>{{ l.t }}</span>
            </a>
          }
        </nav>

        <div class="adm-side-foot">
          <a class="adm-site" href="/" target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" width="18" height="18"><path d="M14 4h6v6M20 4l-9 9M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h14a1 1 0 001-1v-4"/></svg>
            عرض الموقع
          </a>
          <button class="adm-logout" type="button" (click)="out()">خروج</button>
        </div>
      </aside>

      <div class="adm-body">
        <header class="adm-top">
          <a class="adm-top-logo" routerLink="/admin">
            <img src="img/logo.jpg" alt="بريسكي" />
          </a>
          <b class="adm-top-t">لوحة التحكم</b>

          <div class="adm-top-actions">
            <a class="adm-top-ic" href="/" target="_blank" rel="noopener" aria-label="الموقع" title="افتح الموقع">
              <img src="img/icons/site.svg" alt="" />
            </a>
            <a class="adm-top-ic" routerLink="/admin/notifications" aria-label="الإشعارات">
              <img src="img/icons/bell.svg" alt="" />
              @if (unread() > 0) {
                <span class="adm-top-badge">{{ unread() }}</span>
              }
            </a>
            <button class="adm-logout sm" type="button" (click)="out()">خروج</button>
          </div>

        </header>

        <main class="adm-main">
          <router-outlet />
        </main>
      </div>

      <nav class="adm-bottom">
        @for (l of links; track l.to) {
          <a [routerLink]="l.to" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: l.exact }">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="21" height="21"><path [attr.d]="l.icon" /></svg>
            <span>{{ l.t }}</span>
          </a>
        }
      </nav>
    </div>
  `,
})
export class AdminShell implements OnDestroy {
  private readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);
  readonly data = inject(AdminData);
  price = egp;

  private readonly seen = signal<number>(Number(localStorage.getItem(SEEN_KEY) || 0) || Date.now());

  readonly links = [
    { to: '/admin', t: 'الرئيسية', exact: true, icon: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z' },
    { to: '/admin/orders', t: 'الطلبات', exact: false, icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6' },
    { to: '/admin/products', t: 'المنتجات', exact: false, icon: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8' },
    { to: '/admin/categories', t: 'الأقسام', exact: false, icon: 'M20.6 13.4L12 22l-9-9V4h9z' },
    { to: '/admin/more', t: 'المزيد', exact: false, icon: 'M4 6h16M4 12h16M4 18h16' },
  ];

  /** آخر الطلبات اللي دخلت بعد آخر مرة فتح الإشعارات. */
  private readonly fresh = computed<AdminOrder[]>(() =>
    this.data.orders().filter((o) => new Date(o.created_at).getTime() > this.seen())
  );

  readonly unread = computed(() => this.fresh().length);
  readonly events = computed(() => this.fresh().slice(0, 8));

  private readonly live = inject(AdminLive);
  private offLive: (() => void) | null = null;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private fallbackTimer: ReturnType<typeof setInterval> | null = null;
  private readonly onVisible = () => {
    if (document.visibilityState === 'visible') this.queueRefresh(0);
  };

  constructor() {
    this.data.ensure();
    // أول ما يفتح اللوحة، بنعلّم الطلبات القديمة كمقروءة.
    if (!localStorage.getItem(SEEN_KEY)) {
      setTimeout(() => this.markSeen(), 1200);
    }
    // لايف: أي طلب جديد أو تغيير حالة بيوصل هنا على طول من غير تحديث الصفحة.
    this.live.start();
    this.offLive = this.live.on(() => this.queueRefresh(400));
    // لو الريالتايم مش شغال، بنسحب كل ٢٠ ثانية كخطة بديلة.
    this.fallbackTimer = setInterval(() => {
      if (!this.live.active && document.visibilityState === 'visible') this.queueRefresh(0);
    }, 20000);
    document.addEventListener('visibilitychange', this.onVisible);
    window.addEventListener('focus', this.onVisible);
  }

  ngOnDestroy() {
    this.offLive?.();
    this.offLive = null;
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    if (this.fallbackTimer) clearInterval(this.fallbackTimer);
    document.removeEventListener('visibilitychange', this.onVisible);
    window.removeEventListener('focus', this.onVisible);
    this.live.stop();
  }

  /** بنجمع التغييرات المتتابعة في تحديث واحد. */
  private queueRefresh(delay: number) {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = null;
      this.data.refreshQuiet();
    }, delay);
  }

  when(iso: string) {
    try {
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }).format(new Date(iso));
    } catch {
      return iso.slice(0, 16);
    }
  }

  markSeen() {
    const t = Date.now();
    this.seen.set(t);
    try {
      localStorage.setItem(SEEN_KEY, String(t));
    } catch {
      /* ignore */
    }
  }



  out() {
    this.auth.logout();
    this.router.navigateByUrl('/admin/login');
  }
}
