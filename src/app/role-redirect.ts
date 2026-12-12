import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AdminAuth } from './admin/admin-auth';

/**
 * مسار مش بتاع التطبيق ده: بنعمل تنقّل كامل (مش راوتر) للتطبيق الصح،
 * عشان حساب الأدمن اللي بيدخل من شاشة الكاشير ما يتحولش لشاشة «حساب غلط».
 */
@Component({
  selector: 'app-role-redirect',
  template: `<div class="rr"><span>ثانية…</span></div>`,
  styles: [
    `
      .rr {
        min-height: 100vh;
        display: grid;
        place-items: center;
        background: #fdf7ee;
        color: #7a6a5c;
        font-weight: 800;
      }
    `,
  ],
})
export class RoleRedirect {
  private readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);

  constructor() {
    void this.go();
  }

  private async go() {
    await this.auth.init();
    const role = this.auth.role();
    if (!this.auth.in() || !role) {
      // صفحة الدخول بتاعة نفس التطبيق (جوه الـ scope) عشان ما نخرجش من وضع التطبيق المستقل
      const here = location.pathname;
      const login = here.startsWith('/courier')
        ? '/courier/login'
        : here.startsWith('/cashier')
          ? '/cashier/login'
          : '/admin/login';
      this.router.navigateByUrl(login);
      return;
    }
    const target = role === 'cashier' ? '/cashier' : role === 'courier' ? '/courier' : '/admin';
    if (location.pathname !== target) location.replace(target);
  }
}
