import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

/** خطوات تثبيت تطبيق الإدارة على الموبايل */
@Component({
  selector: 'app-admin-install',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>تطبيق الإدارة على الموبايل</h1>
          <p class="adm-sub">أيقونة «بريسكي إدارة» لوحدها على الشاشة الرئيسية، بتفتح على لوحة التحكم على طول.</p>
        </div>
        <a class="adm-btn" routerLink="/admin">رجوع للوحة</a>
      </div>

      <div class="ds-stack">
        <div class="ds-card">
          <b class="adm-inst-h">لينك لوحة التحكم</b>
          <div class="adm-inst-url">
            <span dir="ltr">briski-eg.vercel.app/admin</span>
            <button type="button" class="ds-mini" (click)="copy()">{{ copied() ? 'اتنسخ ✓' : 'انسخ اللينك' }}</button>
          </div>
          @if (inWebview()) {
            <p class="adm-muted">انت فاتح اللينك من جوه تطبيق تاني (واتساب مثلاً). التثبيت بيشتغل من المتصفح نفسه.</p>
          }
          <a class="ds-btn block" [href]="browserLink()">افتح في كروم</a>
        </div>

        <div class="ds-card">
          <b class="adm-inst-h">كروم على أندرويد</b>
          <ol class="adm-steps">
            <li>افتح اللينك في كروم.</li>
            <li>الثلاث نقط (⋮) فوق على اليمين.</li>
            <li>«إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».</li>
          </ol>
        </div>

        <div class="ds-card">
          <b class="adm-inst-h">سفاري على آيفون</b>
          <ol class="adm-steps">
            <li>افتح اللينك في سفاري.</li>
            <li>زر المشاركة (المربع اللي فيه سهم لفوق).</li>
            <li>«إضافة إلى الشاشة الرئيسية» ثم «إضافة».</li>
          </ol>
        </div>
      </div>
    </div>
  `,
})
export class AdminInstallPage {
  readonly copied = signal(false);
  readonly inWebview = signal(
    /(wv|FBAN|FBAV|Instagram|Line|WhatsApp|Twitter)/i.test(navigator.userAgent)
  );
  copy() {
    const url = 'https://briski-eg.vercel.app/admin';
    const done = () => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2500);
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done).catch(() => this.fallback(url, done));
    else this.fallback(url, done);
  }
  private fallback(url: string, done: () => void) {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch { /* ignore */ }
    ta.remove();
  }
  browserLink() {
    const u = 'https://briski-eg.vercel.app/admin';
    if (/android/i.test(navigator.userAgent)) {
      return 'intent://briski-eg.vercel.app/admin#Intent;scheme=https;package=com.android.chrome;end';
    }
    return u;
  }
}
