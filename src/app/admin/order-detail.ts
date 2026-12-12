import { Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { waHref } from '../core/phone';
import { AdminData, AdminOrder } from './admin-data';
import { Toast } from '../core/toast';
import { egp, n } from '../core/format';

const STATUSES: { id: AdminOrder['status']; t: string }[] = [
  { id: 'pending_payment', t: 'بانتظار الدفع' },
  { id: 'new', t: 'جديد' },
  { id: 'confirmed', t: 'مؤكد' },
  { id: 'preparing', t: 'بيتجّهز' },
  { id: 'on_the_way', t: 'في الطريق' },
  { id: 'done', t: 'تم التسليم' },
  { id: 'canceled', t: 'ملغي' },
];

/** شاشة الطلب الواحد: العميل، العنوان، الأصناف سطر سطر، الفلوس، والحالة. */
@Component({
  selector: 'app-admin-order-detail',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>طلب #{{ order()?.order_no || '…' }}</h1>
          <p class="adm-sub">{{ order() ? when(order()!.created_at) : '' }}</p>
        </div>
        <a class="adm-btn" routerLink="/admin/orders">رجوع للطلبات</a>
      </div>

      @if (order(); as o) {
        <div class="ds-stack">
          <div class="ds-card" style="padding:14px">
            <div class="lst-row" style="padding:0 0 10px">
              <span class="lst-av">{{ initial(o.customer_name) }}</span>
              <span class="lst-main">
                <b>{{ o.customer_name }}</b>
                <em>{{ o.phone }}</em>
                <span class="lst-prod">{{ o.address }}</span>
              </span>
              <span class="lst-side">
                <span class="lst-chip" [attr.data-s]="o.status">{{ statusLabel(o.status) }}</span>
              </span>
            </div>
            @if (o.lat && o.lng) {
              <a
                class="qa-btn map"
                [href]="'https://www.google.com/maps/search/?api=1&query=' + o.lat + ',' + o.lng"
                target="_blank"
                rel="noopener"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z" /><circle cx="12" cy="10" r="2.6" /></svg>
                <span>موقع العميل</span>
              </a>
            }
            <div class="lst-acts" style="justify-content:flex-start">
              <span class="qa-row">
                <a class="qa-btn" [href]="'tel:' + o.phone" aria-label="اتصال"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M6.6 3.5h2.2l1.5 3.7-1.9 1.4a12.3 12.3 0 0 0 5.5 5.5l1.4-1.9 3.7 1.5v2.2a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" /></svg><span>اتصال</span></a>
                <a class="qa-btn wa" [href]="wa(o.phone)" target="_blank" rel="noopener" aria-label="واتساب"><svg viewBox="0 0 24 24" fill="currentColor" width="19" height="19"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.16 8.16 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.98-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.48c-.16 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.16 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.22-.17-.47-.29Z" /></svg><span>واتساب</span></a>
              </span>
              @if (o.notes) { <span class="adm-muted">ملاحظات: {{ o.notes }}</span> }
            </div>
          </div>

          <div class="ds-card" style="padding:14px">
            <b style="display:block;margin-bottom:10px">أصناف الطلب</b>
            @for (l of o.items; track $index) {
              <div class="lst-line">
                <span>{{ num(l.q) }} × {{ l.name }}</span>
                <b>{{ price(l.price * l.q) }}</b>
              </div>
              @if (l.contents?.length) {
                <div class="lst-line" style="padding-inline-start:14px;opacity:.75;font-size:12.5px">
                  <span>{{ inside(l.contents) }}</span>
                </div>
              }
            }
            <div class="lst-line"><span>المجموع</span><b>{{ price(o.subtotal) }}</b></div>
            @if (o.delivery_fee > 0) {
              <div class="lst-line"><span>التوصيل</span><b>{{ price(o.delivery_fee) }}</b></div>
            }
            @if (o.discount && o.discount > 0) {
              <div class="lst-line disc">
                <span>خصم{{ o.coupon_code ? ' (' + o.coupon_code + ')' : '' }}</span><b>-{{ price(o.discount) }}</b>
              </div>
            }
            <div class="lst-line t"><span>الإجمالي</span><span>{{ price(o.total) }}</span></div>
          </div>

          <div class="ds-card" style="padding:14px">
            <b style="display:block;margin-bottom:10px">الدفع</b>
            <div class="lst-line"><span>الطريقة</span><b>{{ payLabel(o) }}</b></div>
            @if (o.payment_ref) {
              <div class="lst-line"><span>رقم عملية التحويل</span><b dir="ltr">{{ o.payment_ref }}</b></div>
            }
            @if (o.receipt_url) {
              @if (receiptSrc()) {
                <img class="rcp-big" [src]="receiptSrc()!" alt="إيصال الطلب" (click)="showReceipt.set(true)" />
                <div class="lst-acts" style="justify-content:flex-start;margin-top:10px">
                  <a class="lst-act-i solid" [href]="receiptSrc()!" target="_blank" rel="noopener">افتح بالحجم الكامل</a>
                  @if (o.receipt_amount) { <span class="adm-muted">المبلغ اللي قال إنه حوّله: {{ price(o.receipt_amount) }}</span> }
                </div>
              } @else {
                <div class="adm-muted" style="margin-top:8px">بيتم تحميل الإيصال…</div>
              }
            } @else if (o.payment_method !== 'cod') {
              <div class="adm-muted" style="margin-top:8px">مفيش إيصال مرفوع لسه</div>
            }
          </div>

          @if (o.status === 'pending_payment') {
            <div class="ds-card pay-appr">
              <b class="pay-appr-t">بانتظار تأكيد الدفع</b>
              <p class="pay-appr-s">
                العميل قال إنه حوّل {{ price(o.receipt_amount || o.total) }}. راجع صورة الإيصال فوق، وبعدين أكّد أو ارفض.
              </p>
              @if (!rejectOpen()) {
                <div class="pay-appr-b">
                  <button type="button" class="adm-btn primary" [disabled]="busy()" (click)="approve(o)">تأكيد الدفع</button>
                  <button type="button" class="adm-btn ghost" [disabled]="busy()" (click)="rejectOpen.set(true)">رفض</button>
                </div>
              } @else {
                <input
                  class="adm-input pay-appr-in"
                  placeholder="سبب الرفض (بيوصل للعميل)"
                  [value]="reason()"
                  (input)="reason.set(val($event))"
                />
                <div class="pay-appr-b">
                  <button type="button" class="adm-btn primary" [disabled]="busy() || reason().trim().length < 3" (click)="reject(o)">تأكيد الرفض</button>
                  <button type="button" class="adm-btn ghost" (click)="rejectOpen.set(false)">إلغاء</button>
                </div>
              }
            </div>
          }

          @if (o.status === 'done') {
            <div class="ds-card" style="padding:14px">
              <b style="display:block;margin-bottom:6px">الطلب متسلّم — مقفول</b>
              <p class="adm-muted" style="margin-bottom:6px">
                @if (o.courier_id) {
                  وصّله: <b>{{ courierName(o.courier_id) }}</b>
                  @if (courierPhone(o.courier_id)) {
                    <span dir="ltr" style="margin-inline-start:6px">{{ courierPhone(o.courier_id) }}</span>
                  }
                } @else {
                  من غير دليفري
                }
              </p>
              @if (o.confirmed_by) {
                <p class="adm-muted" style="margin-bottom:6px">الكاشير: {{ cashierName(o.confirmed_by) }}</p>
              }
              <p class="adm-muted">بعد التسليم الطلب للقراءة فقط: مفيش تغيير حالة ولا إعادة إسناد لدليفري تاني.</p>
            </div>
          } @else {
          <div class="ds-card" style="padding:14px">
            <b style="display:block;margin-bottom:10px">الدليفري</b>
            @if (o.courier_id) {
              <p class="adm-muted" style="margin-bottom:8px">مسند لـ {{ courierName(o.courier_id) }}
                @if (courierPhone(o.courier_id)) {
                  <span dir="ltr" style="margin-inline-start:6px">{{ courierPhone(o.courier_id) }}</span>
                }
              </p>
            } @else {
              <p class="adm-muted" style="margin-bottom:8px">من غير دليفري — مش مسند لحد دلوقتي.</p>
            }
            @if (o.confirmed_by) {
              <p class="adm-muted" style="margin-bottom:8px">الكاشير: {{ cashierName(o.confirmed_by) }}</p>
            }
            <div class="sh-couriers">
              @for (c of couriers(); track c.id) {
                <button
                  class="sh-cour"
                  type="button"
                  [class.on]="o.courier_id === c.id"
                  [disabled]="busy()"
                  (click)="pick.set(c.id); assign(o)"
                >
                  <b>{{ c.name }}</b>
                  <span>{{ o.courier_id === c.id ? 'مسند له' : 'اختاره' }}</span>
                </button>
              }
              @if (!couriers().length) {
                <span class="sh-none">مفيش دليفري متسجلين لسه.</span>
              }
            </div>
          </div>

          <div class="ds-card" style="padding:14px">
            <b style="display:block;margin-bottom:10px">حالة الطلب</b>
            <div class="lst-acts" style="justify-content:flex-start">
              @for (s of statuses; track s.id) {
                <button
                  type="button"
                  class="lst-act-i"
                  [class.solid]="o.status === s.id"
                  [disabled]="busy()"
                  (click)="setStatus(o, s.id)"
                >
                  {{ s.t }}
                </button>
              }
            </div>
          </div>
          }
        </div>
      } @else {
        <div class="lst-empty"><b>الطلب مش موجود</b>ارجع لقائمة الطلبات وافتحه من هناك.</div>
      }

      @if (showReceipt() && order()?.receipt_url) {
        <div class="adm-modal" (click)="showReceipt.set(false)">
          <div class="adm-modal-in" (click)="$event.stopPropagation()">
            <header>
              <b>إيصال الطلب #{{ order()!.order_no }}</b>
              <button type="button" class="adm-modal-x" (click)="showReceipt.set(false)">✕</button>
            </header>
            <img class="adm-modal-img" [src]="receiptSrc()!" alt="إيصال" />
          </div>
        </div>
      }
    </div>
  `,
})
export class AdminOrderDetail {
  readonly data = inject(AdminData);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(Toast);
  price = egp;
  wa = waHref;
  num = n;
  readonly statuses = STATUSES;
  readonly busy = signal(false);
  readonly rejectOpen = signal(false);
  readonly couriers = signal<{ id: string; name: string; phone?: string }[]>([]);
  readonly pick = signal('');
  readonly reason = signal('');
  readonly showReceipt = signal(false);
  readonly receiptSrc = signal<string | null>(null);

  private readonly id = this.route.snapshot.paramMap.get('id') || '';

  readonly order = computed<AdminOrder | undefined>(() => this.data.orders().find((o) => o.id === this.id));

  constructor() {
    void this.loadCouriers();
    void this.data.ensure();
    // الباكت خاص، فبنطلب لينك مؤقت للصورة بدل ما نستخدم المسار على طول
    effect(() => {
      const path = this.order()?.receipt_url;
      if (path) void this.sign(path);
    });
  }

  private async sign(path: string) {
    const url = await this.data.receiptUrl(path);
    this.receiptSrc.set(url);
  }

  initial(name: string): string {
    return (name || '؟').trim().charAt(0);
  }

  inside(list: { name: string; q: number }[]): string {
    return list.map((i) => `${n(i.q)} ${i.name}`).join(' + ');
  }

  statusLabel(s: string): string {
    return STATUSES.find((x) => x.id === s)?.t ?? s;
  }

  payLabel(o: AdminOrder): string {
    if (o.payment_label) return o.payment_label;
    return o.payment_method === 'cod' ? 'دفع عند الاستلام' : o.payment_method;
  }

  when(iso: string): string {
    try {
      const d = new Date(iso);
      const ap = d.getHours() < 12 ? 'ص' : 'م';
      const h = d.getHours() % 12 || 12;
      return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}، ${h}:${String(d.getMinutes()).padStart(2, '0')} ${ap}`;
    } catch {
      return iso;
    }
  }

  readonly admins = signal<{ user_id: string; email: string }[]>([]);

  cashierName(id: string): string {
    return this.admins().find((a) => a.user_id === id)?.email || 'كاشير';
  }

  courierName(id: string): string {
    return this.couriers().find((c) => c.id === id)?.name || 'كورير';
  }

  courierPhone(id: string): string {
    return this.couriers().find((c) => c.id === id)?.phone || '';
  }

  async assign(o: AdminOrder) {
    if (o.status === 'done') return;
    if (!this.data || !this.pick()) return;
    this.busy.set(true);
    const e = await this.data.assignCourier(o.id, this.pick());
    this.busy.set(false);
    this.toast.show(e || 'اتسند للدليفري');
  }

  private async loadCouriers() {
    const { data } = await (await import('../core/supabase')).supabase!
      .from('couriers')
      .select('id,name,phone')
      .eq('is_active', true);
    this.couriers.set((data ?? []) as { id: string; name: string; phone?: string }[]);
    const a = await (await import('../core/supabase')).supabase!.from('admins').select('user_id,email');
    this.admins.set(((a.data ?? []) as { user_id: string; email: string }[]));
  }

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  async approve(o: AdminOrder) {
    this.busy.set(true);
    const e = await this.data.setOrderStatus(o.id, 'confirmed');
    this.busy.set(false);
    this.toast.show(e || 'اتأكد الدفع والطلب دخل قايمة الطلبات');
  }

  async reject(o: AdminOrder) {
    const why = this.reason().trim();
    if (why.length < 3) return;
    this.busy.set(true);
    const e = await this.data.setOrderStatus(o.id, 'canceled', why);
    this.busy.set(false);
    this.rejectOpen.set(false);
    this.toast.show(e || 'اترفض الإيصال والسبب بيوصل للعميل');
  }

  async setStatus(o: AdminOrder, s: string) {
    if (o.status === 'done' || s === o.status) return;
    this.busy.set(true);
    const e = await this.data.setOrderStatus(o.id, s as AdminOrder['status']);
    this.busy.set(false);
    if (e) {
      this.toast.show(e);
      return;
    }
    this.toast.show('تم تحديث حالة الطلب');
  }
}
