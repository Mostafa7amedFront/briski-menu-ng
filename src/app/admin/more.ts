import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AdminAuth } from './admin-auth';

@Component({
  selector: 'app-admin-more',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>المزيد</h1>
          <p class="adm-sub">كل أدوات اللوحة في مكان واحد.</p>
        </div>
      </div>

      <div class="ds-stack">
        @if (!standalone() && !dismissed()) {
        <div class="ds-card adm-inst">
          <button type="button" class="adm-inst-x" aria-label="قفل" (click)="hideInstall()">✕</button>
          <div class="adm-inst-top">
            <img src="img/admin-192.png" alt="" />
            <span>
              <b>تطبيق الإدارة على الموبايل</b>
              <small>أيقونة «بريسكي إدارة» على الشاشة الرئيسية، بتفتح على لوحة التحكم على طول.</small>
            </span>
          </div>
          <div class="adm-inst-url">
            <span dir="ltr">briski-eg.vercel.app/admin</span>
            <button type="button" class="ds-mini" (click)="copy()">{{ copied() ? 'اتنسخ ✓' : 'انسخ اللينك' }}</button>
          </div>
          @if (canInstall()) {
            <button class="ds-btn block" type="button" (click)="install()">تثبيت التطبيق</button>
          }
          <a class="ds-btn block" [href]="browserLink()">افتح في كروم</a>
          <div class="adm-inst-steps">
            <span><b>كروم أندرويد:</b> الثلاث نقط (⋮) ← «إضافة إلى الشاشة الرئيسية».</span>
            <span><b>سفاري آيفون:</b> مشاركة ← «إضافة إلى الشاشة الرئيسية».</span>
          </div>
          <a class="adm-inst-more" routerLink="/admin/install">خطوات التثبيت بالتفصيل</a>
        </div>
        }

        <div class="ds-tiles">
          @for (t of tiles; track t.t) {
            <a class="ds-tile" [routerLink]="t.to">
              <span class="ds-tile-ic"><img [src]="t.icon" alt="" /></span>
              <b>{{ t.t }}</b>
              <small>{{ t.s }}</small>
            </a>
          }
        </div>

        <a class="adm-inst-more adm-inst-more--foot" routerLink="/admin/install">خطوات تثبيت تطبيق الإدارة</a>

        <button class="ds-btn block" type="button" (click)="out()">خروج من الحساب</button>
      </div>
    </div>
  `,
})
export class AdminMore {
  private readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);

  readonly canInstall = signal(false);
  readonly copied = signal(false);
  readonly dismissed = signal(localStorage.getItem('briski-admin-inst-hidden') === '1');
  readonly standalone = signal(
    window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true
  );

  hideInstall() {
    this.dismissed.set(true);
    try { localStorage.setItem('briski-admin-inst-hidden', '1'); } catch { /* ignore */ }
  }
  readonly inWebview = signal(/(wv|FBAN|FBAV|Instagram|Line|WhatsApp|Twitter)/i.test(navigator.userAgent));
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
    });
  }

  copy() {
    const url = 'https://briski-eg.vercel.app/admin';
    const done = () => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2500);
    };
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
    if (/android/i.test(navigator.userAgent)) {
      return 'intent://briski-eg.vercel.app/admin#Intent;scheme=https;package=com.android.chrome;end';
    }
    return 'https://briski-eg.vercel.app/admin';
  }

  async install() {
    if (!this.deferred) return;
    this.deferred.prompt();
    await this.deferred.userChoice;
    this.deferred = null;
    this.canInstall.set(false);
  }

  readonly tiles = [
    { to: '/admin/payments', icon: 'img/icons/wallet.svg', t: 'طرق الدفع', s: 'فودافون كاش وإنستاباي والأرقام' },
    { to: '/admin/settings', icon: 'img/icons/gear.svg', t: 'الإعدادات', s: 'الفروع، التوصيل، الأرقام، السوشيال' },
    { to: '/admin/coupons', icon: 'img/icons/discount.svg', t: 'كوبونات الخصم', s: 'كودات خصم بنسبة أو بمبلغ' },
    { to: '/admin/reports', icon: 'img/icons/reports.svg', t: 'التقارير', s: 'مبيعات وأرباح الفترة' },
    { to: '/admin/offers', icon: 'img/icons/discount.svg', t: 'العروض', s: 'عروض بمكوناتها وسعرها' },
    { to: '/admin/categories', icon: 'img/icons/tag.svg', t: 'الأقسام', s: 'أقسام المنيو وترتيبها' },
    { to: '/admin/products', icon: 'img/icons/units.svg', t: 'المنتجات', s: 'الأصناف والأسعار والصور' },
    { to: '/admin/customers', icon: 'img/icons/customers.svg', t: 'العملاء', s: 'مين طلب وكام مرة' },
    { to: '/admin/notifications', icon: 'img/icons/bell.svg', t: 'الإشعارات', s: 'طلبات جديدة وملاحظات' },
    { to: '/admin/delivery', icon: 'img/icons/orders.svg', t: 'الدليفري', s: 'حسابات الكوريرز وحالتهم' },
    { to: '/admin/cashiers', icon: 'img/icons/cash.svg', t: 'الكاشير', s: 'حسابات الكاشير' },
    { to: '/', icon: 'img/icons/site.svg', t: 'الموقع', s: 'افتح منيو بريسكي زي العميل' },
  ];

  out() {
    this.auth.logout();
    this.router.navigateByUrl('/admin/login');
  }
}
