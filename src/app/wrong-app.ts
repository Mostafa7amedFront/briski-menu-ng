import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AdminAuth } from './admin/admin-auth';

/** حساب مسجّل بس مش من حق الدور ده: بنقول له بدل ما الصفحة تلف وتفضل فاضية */
@Component({
  selector: 'app-wrong-app',
  template: `
    <div class="wrong">
      <img src="img/logo.jpg" alt="بريسكي" />
      <b>الحساب ده مش حساب {{ role() }}</b>
      <p>سجّل خروج وادخل بحساب {{ role() }} الصح.</p>
      <button type="button" (click)="out()">خروج</button>
    </div>
  `,
  styles: [
    `
      .wrong {
        min-height: 100vh;
        display: grid;
        place-items: center;
        align-content: center;
        gap: 10px;
        text-align: center;
        padding: 24px;
        background: #fdf7ee;
        font-family: inherit;
      }
      .wrong img {
        width: 84px;
        height: 84px;
        border-radius: 20px;
        object-fit: cover;
      }
      .wrong b {
        font-size: 16px;
        font-weight: 900;
        color: #2a1a14;
      }
      .wrong p {
        margin: 0;
        font-size: 13px;
        color: #7a6a5c;
      }
      .wrong button {
        margin-top: 8px;
        border: 0;
        border-radius: 14px;
        background: #630716;
        color: #fff;
        font: inherit;
        font-weight: 900;
        padding: 12px 28px;
      }
    `,
  ],
})
export class WrongApp {
  private readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);

  role(): string {
    const r = document.documentElement.getAttribute('data-role');
    return r === 'cashier' ? 'كاشير' : 'دليفري';
  }

  async out() {
    await this.auth.logout();
    this.router.navigateByUrl('/admin/login');
  }
}
