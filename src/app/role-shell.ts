import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ToastHost } from './ui/toast-host';

type Tab = { to: string; t: string; icon: string };

/** إطار شاشات الموظفين: راوتر + شريط سفلي بحاجات الدور بس + توست */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastHost, RouterLink, RouterLinkActive],
  template: `
    <router-outlet />
    @if (tabs().length) {
      <nav class="role-nav">
        @for (l of tabs(); track l.to) {
          <a [routerLink]="l.to" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: l.to.split('/').length === 2 }">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="21" height="21"><path [attr.d]="l.icon" /></svg>
            <span>{{ l.t }}</span>
          </a>
        }
      </nav>
    }
    <app-toast />
  `,
})
export class RoleShell {
  private readonly router = inject(Router);
  private readonly url = signal('');

  constructor() {
    this.url.set(this.router.url);
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationEnd) this.url.set(e.urlAfterRedirects);
    });
  }

  /** شريط الدور: كل تطبيق فيه قسمين بس — شغله وحسابه */
  tabs(): Tab[] {
    const u = this.url();
    if (!u || u.includes('/login') || u.includes('/wrong')) return [];
    const role = document.documentElement.getAttribute('data-role');
    if (role === 'courier') {
      return [
        { to: '/courier', t: 'طلباتي', icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6' },
      ];
    }
    if (role === 'cashier') {
      return [
        { to: '/cashier', t: 'الطلبات', icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6' },
        { to: '/cashier/delivery', t: 'الدليفري', icon: 'M3 7h11v8H3zM14 10h4l3 3v2h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z' },
      ];
    }
    return [];
  }
}
