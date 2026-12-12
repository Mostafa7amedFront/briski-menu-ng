import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminData, AdminOrder } from './admin-data';
import { egp, n, pl } from '../core/format';
import { waHref } from '../core/phone';
import { supabase } from '../core/supabase';
import { Toast } from '../core/toast';

/** صفحة العميل: كل طلباته وإجمالياته. */
@Component({
  selector: 'app-admin-customer',
  imports: [RouterLink],
  template: `
    <div class="adm-page cd-page">
      <div class="adm-head">
        <div>
          <h1>العميل</h1>
          <p class="adm-sub">كل طلباته من أول يوم، وصورته على البوستر</p>
        </div>
        <a class="ds-btn sm" routerLink="/admin/customers">رجوع</a>
      </div>

      <section class="cdc-hero">
        <div class="cdc-id">
          <span class="cdc-av">
            @if (photo()) {
              <img [src]="photo()!" alt="" />
            } @else {
              <b>{{ initial() }}</b>
            }
            <label class="cdc-cam" title="صورة العميل">
              <input type="file" accept="image/*" hidden (change)="pickPhoto($event)" />
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.6-2.4h6.8L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.2" /></svg>
            </label>
          </span>
          <span class="cdc-txt">
            <b>{{ name() || 'عميل' }}</b>
            <em dir="ltr">{{ phone() }}</em>
          </span>
        </div>
        <div class="cdc-acts">
          <a class="cdc-btn" [href]="'tel:' + phone()"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6.6 3.5h2.2l1.5 3.7-1.9 1.4a12.3 12.3 0 0 0 5.5 5.5l1.4-1.9 3.7 1.5v2.2a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" /></svg>اتصال</a>
          <a class="cdc-btn" [href]="wa(phone())" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.16 8.16 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Z" /></svg>واتساب</a>
          <a class="cdc-btn gold" [routerLink]="['/admin/poster', phone()]"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v14H4zM8 5v14M16 5v14" /></svg>بوستر عميل الشهر</a>
        </div>
      </section>

      @if (!orders().length) {
        <div class="cust-empty">
          <b>مفيش طلبات للعميل ده</b>
          <span>مفيش أي طلب مسجل على الرقم {{ phone() }}.</span>
        </div>
      } @else {
        <div class="cdc-kpis">
          <div><span>الطلبات</span><b>{{ num(orders().length) }}</b></div>
          <div><span>المصروف</span><b>{{ price(spent()) }}</b></div>
          <div><span>آخر طلب</span><b class="cdc-d">{{ when(lastAt()) }}</b></div>
        </div>

        <div class="cdc-h"><h2>طلباته</h2><span>{{ cntOrders(orders().length) }}</span></div>
        <div class="cdc-list">
          @for (o of orders(); track o.id) {
            <a class="cdc-ord" [routerLink]="['/admin/orders', o.id]">
              <div class="cdc-ord-h">
                <b dir="ltr">#{{ o.order_no }}</b>
                <span class="lst-chip" [attr.data-s]="o.status">{{ statusLabel(o.status) }}</span>
              </div>
              <div class="cdc-ord-m">{{ when(o.created_at) }} · {{ pay(o) }}</div>
              <div class="cdc-ord-i">
                @for (l of o.items; track $index) {
                  <span>{{ num(l.q) }} × {{ l.name }}</span>
                }
              </div>
              <div class="cdc-ord-t"><span>{{ cnt(o.items.length) }}</span><b>{{ price(o.total) }}</b></div>
            </a>
          }
        </div>
      }
    </div>
  `,
})
export class AdminCustomer {
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(Toast);
  readonly data = inject(AdminData);
  readonly photo = signal<string | null>(null);
  price = egp;
  num = n;
  wa = waHref;

  readonly phone = computed(() => String(this.route.snapshot.paramMap.get('phone') || ''));

  readonly orders = computed<AdminOrder[]>(() => {
    const key = this.phone().replace(/\D/g, '');
    return this.data
      .orders()
      .filter((o) => (o.phone || '').replace(/\D/g, '') === key)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  });

  readonly name = computed(() => this.orders()[0]?.customer_name || '');
  readonly spent = computed(() =>
    this.orders().filter((o) => o.status !== 'canceled').reduce((t, o) => t + Number(o.total || 0), 0)
  );
  readonly lastAt = computed(() => this.orders()[0]?.created_at || '');

  constructor() {
    this.data.ensure();
    void this.loadPhoto();
  }

  initial(): string {
    const n = (this.name() || 'ع').trim();
    return n.slice(0, 1);
  }

  private last10(): string {
    return this.phone().replace(/\D/g, '').slice(-10);
  }

  /** صورة العميل محفوظة في سجله، وبتظهر هنا وفي البوستر. */
  private async loadPhoto(): Promise<void> {
    if (!supabase) return;
    try {
      const { data } = await supabase.from('customer_photos').select('url').eq('phone', this.last10()).maybeSingle();
      const url = (data as { url?: string } | null)?.url;
      if (url) this.photo.set(url);
    } catch {
      /* مفيش صورة */
    }
  }

  pickPhoto(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0];
    const sb = supabase;
    if (!file || !sb) return;
    if (file.size > 6 * 1024 * 1024) {
      this.toast.show('الصورة كبيرة — اختار صورة أصغر من ٦ ميجا');
      return;
    }
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${this.last10()}-${Date.now()}.${ext}`;
    void sb.storage
      .from('customer-photos')
      .upload(path, file, { upsert: true, contentType: file.type || 'image/jpeg' })
      .then(async ({ error }) => {
        if (error) throw new Error(error.message);
        const { data } = sb.storage.from('customer-photos').getPublicUrl(path);
        const url = data.publicUrl;
        await sb
          .from('customer_photos')
          .upsert({ phone: this.last10(), url, updated_at: new Date().toISOString() }, { onConflict: 'phone' });
        this.photo.set(url);
        this.toast.show('صورة العميل اتحفظت');
      })
      .catch((err) => this.toast.show(err instanceof Error ? err.message : 'الرفع فشل'));
  }

  cntOrders(v: number): string {
    return `${n(v)} ${pl(v, 'طلب واحد', 'طلبين', 'طلبات', 'طلب')}`;
  }

  cnt(v: number): string {
    return `${n(v)} ${pl(v, 'عنصر', 'عنصرين', 'عناصر', 'عنصر')}`;
  }

  when(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return `${n(d.getDate())}/${n(d.getMonth() + 1)}/${n(d.getFullYear())}`;
  }

  pay(o: AdminOrder): string {
    if (o.payment_method === 'cod') return 'عند الاستلام';
    if (o.payment_method === 'vodafone') return 'فودافون كاش';
    if (o.payment_method === 'instapay') return 'إنستاباي';
    return o.payment_label || o.payment_method;
  }

  statusLabel(s: string): string {
    const m: Record<string, string> = {
      new: 'جديد', confirmed: 'مؤكد', preparing: 'بيتجّهز', on_the_way: 'في الطريق', done: 'تم التسليم', canceled: 'ملغي',
    };
    return m[s] ?? s;
  }
}
