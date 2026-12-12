import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminData, AdminOrder } from './admin-data';
import { egp, n } from '../core/format';
import { Push } from '../core/push';

const SEEN_KEY = 'briski-admin-seen';

type Note = {
  id: string;
  icon: string;
  title: string;
  code?: string;
  sub: string;
  at: string;
  meta?: string[];
  to: (string | number)[];
  tone: 'new' | 'warn';
};

/** شاشة الإشعارات: كل إشعار بيفتح الحاجة اللي هو عنها. */
@Component({
  selector: 'app-admin-notifications',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>الإشعارات</h1>
          <p class="adm-sub">كل حاجة محتاجة انتباهك: طلبات جديدة، إيصالات اترفعت، ومنتجات محتاجة مراجعة.</p>
        </div>
      </div>

      <div class="nt-push">
        <span class="nt-push-t">إشعارات الموبايل</span>
        <button
          type="button"
          class="sw"
          role="switch"
          [class.on]="push.state() === 'on'"
          [attr.aria-checked]="push.state() === 'on'"
          [attr.aria-label]="'إشعارات الموبايل'"
          [disabled]="push.state() === 'busy' || push.state() === 'unsupported' || push.state() === 'denied'"
          (click)="togglePush()"
        >
          <span class="sw-k"></span>
        </button>
      </div>

      @if (push.ios && !push.standalone) {
        <p class="nt-note">على الآيفون الإشعارات بتشتغل بعد ما الموقع يتضاف للشاشة الرئيسية (iOS 16.4 وأحدث).</p>
      }
      @if (push.state() === 'denied') {
        <p class="nt-note">المتصفح رافض إشعارات الموقع ده. السماح بيتغيّر من إعدادات الموقع في المتصفح.</p>
      }
      @if (push.state() === 'unsupported') {
        <p class="nt-note">المتصفح ده مش بيدعم الإشعارات.</p>
      }
      @if (push.error()) { <p class="nt-note err">{{ push.error() }}</p> }

      @if (data.error()) { <div class="adm-err">{{ data.error() }}</div> }

      <div class="ds-stack">
        @if (data.loading() && !notes().length) {
          <div class="ds-empty">بيتحمّل…</div>
        }

        @if (newCount() > 0) {
          <div class="ds-stats">
            <div class="ds-stat">
              <i><img src="img/icons/orders.svg" alt="" /></i>
              <b>{{ num(newCount()) }}</b>
              <span>طلب جديد</span>
            </div>
            <div class="ds-stat">
              <i><img src="img/icons/cash.svg" alt="" /></i>
              <b>{{ num(receiptCount()) }}</b>
              <span>إيصال مرفوع</span>
            </div>
            <div class="ds-stat">
              <i><img src="img/icons/awaiting.svg" alt="" /></i>
              <b>{{ num(warnCount()) }}</b>
              <span>ملاحظة على منتج</span>
            </div>
          </div>
        }

        @for (nt of notes(); track nt.id) {
          <a class="nt-item" [routerLink]="nt.to">
            <span class="nt-date">
              @if (nt.at) {
                <b>{{ day(nt.at) }}</b>
                <span>{{ clock(nt.at) }}</span>
              } @else {
                <b>—</b>
                <span>دلوقتي</span>
              }
            </span>
            <span class="nt-body">
              <b class="nt-title">{{ nt.title }}@if (nt.code) {<span class="ord-no" dir="ltr">{{ nt.code }}</span>}</b>
              @if (nt.meta?.length) {
                <span class="nt-meta">
                  @for (m of nt.meta; track $index) { <span>{{ m }}</span> }
                </span>
              }
            </span>
            @if (nt.tone === 'new') { <span class="nt-chip">جديد</span> }
          </a>
        }

        @if (!notes().length && !data.loading()) {
          <div class="ds-empty">
            <b>مفيش إشعارات</b>
            أول ما طلب يدخل أو إيصال يترفع، هتلاقيه هنا.
          </div>
        }
      </div>
    </div>
  `,
})
export class AdminNotifications {
  readonly data = inject(AdminData);
  readonly push = inject(Push);
  num = n;
  price = egp;

  day(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return `${n(d.getDate())}/${n(d.getMonth() + 1)}`;
  }

  clock(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return `${n(String(d.getHours()).padStart(2, '0'))}:${n(String(d.getMinutes()).padStart(2, '0'))}`;
  }

  private readonly seen = signal<number>(Number(localStorage.getItem(SEEN_KEY) || 0) || 0);

  constructor() {
    this.data.ensure();
    this.push.init();
    this.push.watchSwUpdates();
    setTimeout(() => this.markSeen(), 900);
  }

  readonly notes = computed<Note[]>(() => {
    const out: Note[] = [];
    const orders = [...this.data.orders()].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    for (const o of orders) {
      if (o.status === 'new') {
        out.push({
          id: 'o-' + o.id,
          icon: 'img/icons/orders.svg',
          title: 'طلب جديد',
          code: o.order_no,
          sub: '',
          meta: [o.customer_name, egp(o.total), this.pay(o)].filter(Boolean) as string[],
          at: o.created_at,
          to: ['/admin/orders', o.id],
          tone: 'new',
        });
      }
      if (o.receipt_url) {
        out.push({
          id: 'r-' + o.id,
          icon: 'img/icons/cash.svg',
          title: 'إيصال مرفوع للطلب',
          code: o.order_no,
          sub: '',
          meta: [o.receipt_amount ? 'بمبلغ ' + egp(Number(o.receipt_amount)) : 'إيصال تحويل', this.pay(o)].filter(Boolean) as string[],
          at: o.created_at,
          to: ['/admin/orders', o.id],
          tone: 'new',
        });
      }
    }
    const noImg = this.data.items().filter((p) => !p.image_url).length;
    if (noImg > 0) {
      out.push({
        id: 'pi-all',
        icon: 'img/icons/units.svg',
        title: 'منتجات بدون صورة',
        sub: this.num(noImg) + ' منتج محتاج صورة عشان يبان حلو في المنيو',
        at: '',
        to: ['/admin/products'],
        tone: 'warn',
      });
    }
    const off = this.data.items().filter((p) => p.is_available === false).length;
    if (off > 0) {
      out.push({
        id: 'pa-all',
        icon: 'img/icons/awaiting.svg',
        title: 'منتجات متوقفة عن الطلب',
        sub: this.num(off) + ' منتج مخفي من المنيو دلوقتي',
        at: '',
        to: ['/admin/products'],
        tone: 'warn',
      });
    }
    for (const c of this.data.cats()) {
      const count = this.data.countByCat().get(c.id) ?? 0;
      if (!count) {
        out.push({
          id: 'c-' + c.id,
          icon: 'img/icons/tag.svg',
          title: 'قسم فاضي',
          sub: c.name + ' · مفيش أصناف جوّاه',
          at: '',
          to: ['/admin/categories'],
          tone: 'warn',
        });
      }
    }
    return out;
  });

  readonly newCount = computed(() => this.data.orders().filter((o) => o.status === 'new').length);
  readonly receiptCount = computed(() => this.data.orders().filter((o) => !!o.receipt_url).length);
  readonly warnCount = computed(() => this.notes().filter((x) => x.tone === 'warn').length);

  private pay(o: AdminOrder) {
    const m = o.payment_method;
    const base = m === 'vodafone' ? 'فودافون كاش' : m === 'instapay' ? 'إنستاباي' : 'عند الاستلام';
    return o.payment_label ? base + ' · ' + o.payment_label : base;
  }

  when(iso: string) {
    try {
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 16);
    }
  }

  togglePush() {
    if (this.push.state() === 'on') this.push.disable();
    else this.push.enable();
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
}
