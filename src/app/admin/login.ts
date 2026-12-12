import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AdminAuth } from './admin-auth';

@Component({
  selector: 'app-admin-login',
  imports: [FormsModule],
  template: `
    <div class="lg">
      <header class="lg-top">
        <div class="lg-logo"><img src="img/logo.jpg" alt="بريسكي" /></div>
        <h1>{{ head() }}</h1>
        <p>{{ sub() }}</p>
      </header>

      <main class="lg-body">
        <form class="lg-card" (ngSubmit)="go()">
          <h2><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 8l4 4-4 4M14 12H4" /></svg>تسجيل الدخول</h2>
          <p class="lg-sub">ادخل بحساب {{ name(want()) }} عشان تكمل</p>

          <label class="lg-fld">
            <span>الإيميل</span>
            <input
              name="email"
              type="email"
              autocomplete="username"
              inputmode="email"
              dir="ltr"
              [(ngModel)]="email"
              [class.bad]="!!err()"
            />
          </label>

          <label class="lg-fld">
            <span>كلمة المرور</span>
            <div class="lg-pass">
              <input
                name="pass"
                [type]="show() ? 'text' : 'password'"
                autocomplete="current-password"
                [(ngModel)]="pass"
                [class.bad]="!!err()"
              />
              <button type="button" class="lg-eye" (click)="show.set(!show())" [attr.aria-label]="show() ? 'إخفاء' : 'إظهار'">
                @if (show()) {
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="19" height="19"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8"/><path d="M6.7 6.7C4.6 8.1 3 10.2 2 12c1.7 3.3 5.4 6 10 6 1.6 0 3.1-.4 4.4-1M9.9 5.2A9.8 9.8 0 0112 5c4.6 0 8.3 2.7 10 7-.6 1.2-1.5 2.4-2.6 3.4"/></svg>
                } @else {
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="19" height="19"><path d="M2 12c1.7-4.3 5.4-7 10-7s8.3 2.7 10 7c-1.7 4.3-5.4 7-10 7s-8.3-2.7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>
                }
              </button>
            </div>
          </label>

          @if (err()) {
            <div class="adm-err">{{ err() }}</div>
          }

          <button type="submit" class="adm-btn primary block lg-go" [disabled]="busy()">
            {{ busy() ? 'بيدخل...' : 'دخول' }}
          </button>
        </form>

        <a class="lg-back" href="/">رجوع للموقع</a>
      </main>
    </div>
  `,
})
export class AdminLogin {
  readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);

  readonly head = signal('لوحة تحكم بريسكي');
  readonly sub = signal('المنيو والأقسام والطلبات في مكان واحد');
  readonly email = signal('');
  readonly pass = signal('');
  readonly show = signal(false);
  readonly err = signal('');
  readonly busy = signal(false);

  /** الدور اللي الصفحة دي بتقبله: كل تطبيق ليه صفحة دخول بتاعته */
  private want(): 'admin' | 'cashier' | 'courier' {
    const r = document.documentElement.getAttribute('data-role');
    return r === 'cashier' ? 'cashier' : r === 'courier' ? 'courier' : 'admin';
  }

  private name(role: string | null): string {
    return role === 'cashier' ? 'كاشير' : role === 'courier' ? 'دليفري' : role === 'admin' ? 'أدمن' : 'بدون دور';
  }

  constructor() {
    const w = this.want();
    if (w === 'cashier') {
      this.head.set('شاشة الكاشير');
      this.sub.set('دخول الكاشير بس — طلبات العملاء والدفع');
    } else if (w === 'courier') {
      this.head.set('شاشة الدليفري');
      this.sub.set('دخول الدليفري بس — طلباتك في الطريق');
    } else {
      this.head.set('لوحة تحكم بريسكي');
      this.sub.set('دخول الإدارة بس — المنيو والطلبات والتقارير');
    }
  }

  /** أي فشل لازم يبان للمستخدم كرسالة — مفيش «دوست ومفيش حاجة حصلت» */
  async go() {
    if (this.busy()) return;
    this.err.set('');
    this.busy.set(true);
    try {
      const e = await this.auth.login(this.email(), this.pass());
      if (e) {
        this.err.set(e);
        return;
      }
      const got = this.auth.role();
      const want = this.want();
      // قفل الدور: الحساب لازم يكون من نفس دور الصفحة، وبنفصل الجلسة فورًا لو مش كده
      if (got !== want) {
        await this.auth.logout().catch(() => {});
        this.err.set(
          got
            ? `الحساب ده حساب ${this.name(got)}، مش حساب ${this.name(want)}. ادخل من صفحة ${this.name(want)}.`
            : 'الحساب ده مش مربوط بأي دور. اطلب من الأدمن يفعّله الأول.',
        );
        return;
      }
      const home = this.auth.homeFor(got);
      // replaceUrl: the login screen must not stay in history, otherwise a back
      // press lands a signed-in user back on the login form
      const ok = await this.router
        .navigateByUrl(home, { replaceUrl: true })
        .catch(() => false);
      // لو الراوتر رفض المسار، بنفتحه بتنقّل كامل بدل ما الشاشة تفضل واقفة
      if (!ok) location.replace(home);
    } catch (x) {
      this.err.set(
        'حصلت مشكلة في الدخول: ' +
          ((x as { message?: string })?.message || 'جرّب تاني، ولو كررت اتصل بالإدارة.'),
      );
    } finally {
      this.busy.set(false);
    }
  }
}
