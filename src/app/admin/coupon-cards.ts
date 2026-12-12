import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { AdminConfig } from './admin-config';
import { Toast } from '../core/toast';
import { n } from '../core/format';

type Design = 'ticket' | 'wedge' | 'flat' | 'band' | 'classic';

const SITE = 'briski-eg.vercel.app';

/**
 * تصميمات كوبون الخصم: أربع أشكال بنفس هوية بريسكي، والكود بيتكتب على التصميم
 * من بيانات الكوبون الحقيقية، وينزل صورة جاهزة للنشر.
 * التصميمات كلها في نفس الملف عشان أي شكل جديد يتضاف ببلوك واحد.
 */
@Component({
  selector: 'app-admin-coupon-cards',
  imports: [],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>تصميمات الكوبون</h1>
          <p class="adm-sub">
            اختار الكوبون والتصميم، والكود والقيمة والتواريخ بتتكتب لوحدها من البيانات، ونزّل الصورة.
          </p>
        </div>
      </div>

      <div class="cd-bar">
        <label class="adm-fld">
          <span>الكوبون</span>
          <select class="adm-select" [value]="pickedId()" (change)="pickedId.set(val($event))">
            <option value="">اختار كوبون</option>
            @for (c of cfg.coupons(); track c.id) {
              <option [value]="c.id">{{ c.code }} — {{ valueText(c) }}</option>
            }
          </select>
        </label>
        <div class="cd-picks">
          @for (d of designs; track d.id) {
            <button
              type="button"
              class="cd-pick"
              [class.on]="design() === d.id"
              (click)="design.set(d.id)"
            >
              <span class="cd-pick-sw" [attr.data-d]="d.id"></span>
              {{ d.name }}
            </button>
          }
        </div>
        <button class="adm-btn primary" type="button" [disabled]="busy() || !current()" (click)="download()">
          {{ busy() ? 'بيتصدّر…' : 'نزّل الصورة' }}
        </button>
      </div>

      @if (!current()) {
        <p class="cd-hint">اختار كوبون فوق عشان تشوف التصميم.</p>
      } @else {
        <div class="cd-stage" #stage [style.height.px]="stageH()">
          <div class="cd-sheet" #sheet [attr.data-design]="design()" [style.zoom]="scale()">
            <!-- ===== 1) تيكت مايل على خلفية نبيتي ===== -->
            @if (design() === 'ticket') {
              <div class="cd-ticket">
                <div class="cd-row">
                  <span class="cd-kicker">تيكت خصم</span>
                  <img class="cd-logo" src="img/logo-wine.png" alt="بريسكي" />
                </div>
                <div class="cd-disc">
                  <span class="cd-disc-t">خصم</span>
                  <b class="cd-disc-n">{{ valueText(current()!) }}</b>
                </div>
                <p class="cd-line">على كل الأوردرات<br />من الموقع والتطبيق</p>
                <div class="cd-dash"></div>
                <span class="cd-code-l">كود الخصم</span>
                <b class="cd-code" [style.font-size.px]="codeSize()">{{ current()!.code }}</b>
                <span class="cd-dates">{{ datesText() }}</span>
                <div class="cd-qr-row">
                  <span class="cd-scan">امسح الكود<br />واشتري من الموقع</span>
                  <img class="cd-qr" src="img/qr-app.png" alt="QR" />
                </div>
              </div>
              <span class="cd-site">{{ site }}</span>
              <span class="cd-foot">اكتب الكود في صفحة الأوردر</span>
            }

            <!-- ===== 2) كارت كريمي بوتد نبيتي تحت ===== -->
            @if (design() === 'wedge') {
              <div class="cd-top">
                <img class="cd-logo" src="img/logo-wine.png" alt="بريسكي" />
                <span class="cd-kicker">عرض · {{ monthName() }}</span>
              </div>
              <div class="cd-disc cd-disc-r">
                <span class="cd-disc-t">خصم</span>
                <b class="cd-disc-n">{{ valueText(current()!) }}</b>
              </div>
              <p class="cd-line cd-line-l">على كل الأوردرات<br />من الموقع والتطبيق</p>
              <div class="cd-rule"></div>
              <div class="cd-wedge">
                <div class="cd-wedge-txt">
                  <span class="cd-code-l">كود الخصم</span>
                  <b class="cd-code" [style.font-size.px]="codeSize()">{{ current()!.code }}</b>
                  <span class="cd-dates">{{ datesText() }}</span>
                </div>
                <div class="cd-wedge-qr">
                  <img class="cd-qr" src="img/qr-app.png" alt="QR" />
                  <span class="cd-scan">امسح واطلب</span>
                </div>
                <div class="cd-wedge-foot">
                  <span class="cd-site-in">{{ site }}</span>
                  <span class="cd-foot-in">اكتب الكود في صفحة الأوردر</span>
                </div>
              </div>
            }

            <!-- ===== 3) كريمي فلات بخط دهبي ===== -->
            @if (design() === 'flat') {
              <span class="cd-goldbar"></span>
              <div class="cd-top">
                <img class="cd-logo" src="img/logo-wine.png" alt="بريسكي" />
                <span class="cd-kicker">تيكت خصم · {{ monthName() }}</span>
              </div>
              <div class="cd-disc cd-disc-r">
                <span class="cd-disc-t">خصم</span>
                <b class="cd-disc-n">{{ valueText(current()!) }}</b>
              </div>
              <p class="cd-line cd-line-l">على كل الأوردرات<br />من الموقع والتطبيق</p>
              <div class="cd-flat-bottom">
                <div class="cd-flat-perf" aria-hidden="true"></div>
                <div class="cd-flat-grid">
                  <div class="cd-flat-code">
                    <span class="cd-code-l">كود الخصم</span>
                    <b class="cd-code" [style.font-size.px]="codeSize()">{{ current()!.code }}</b>
                    <span class="cd-dates">{{ datesText() }}</span>
                  </div>
                  <div class="cd-flat-qr">
                    <span class="cd-qr-tile"><img class="cd-qr" src="img/qr-app.png" alt="QR" /></span>
                    <span class="cd-scan">امسح الكود<br />واشتري من الموقع</span>
                  </div>
                </div>
                <div class="cd-flat-foot">
                  <span class="cd-site-in">{{ site }}</span>
                  <span class="cd-foot-in">اكتب الكود في صفحة الأوردر</span>
                </div>
              </div>
            }

            <!-- ===== 5) فلات كلاسيك: نفس الكارت القديم، وكل حاجة على خط واحد مع اللوجو ===== -->
            @if (design() === 'classic') {
              <span class="cd-goldbar"></span>
              <div class="cd-cl">
                <div class="cd-cl-top">
                  <img class="cd-logo" src="img/logo-wine.png" alt="بريسكي" />
                  <span class="cd-kicker">تيكت خصم · {{ monthName() }}</span>
                </div>
                <div class="cd-cl-disc">
                  <span class="cd-disc-t">خصم</span>
                  <b class="cd-disc-n">{{ valueText(current()!) }}</b>
                </div>
                <p class="cd-cl-line">على كل الأوردرات<br />من الموقع والتطبيق</p>
                <div class="cd-cl-dash"></div>
                <span class="cd-code-l">كود الخصم</span>
                <b class="cd-code" [style.font-size.px]="codeSize()">{{ current()!.code }}</b>
                <span class="cd-dates">{{ datesText() }}</span>
                <div class="cd-cl-qr">
                  <span class="cd-qr-tile"><img class="cd-qr" src="img/qr-app.png" alt="QR" /></span>
                  <span class="cd-scan">امسح الكود<br />واشتري من الموقع</span>
                </div>
                <div class="cd-cl-foot">
                  <span class="cd-site-in">{{ site }}</span>
                  <span class="cd-foot-in">اكتب الكود في صفحة الأوردر</span>
                </div>
              </div>
            }

            <!-- ===== 4) كارت كريمي على نبيتي بشريطة كود ===== -->
            @if (design() === 'band') {
              <div class="cd-card4">
                <img class="cd-logo cd-logo-c" src="img/logo-wine.png" alt="بريسكي" />
                <span class="cd-kicker cd-kicker-c">عرض الموسم · {{ monthName() }}</span>
                <div class="cd-disc cd-disc-c">
                  <span class="cd-disc-t">خصم</span>
                  <b class="cd-disc-n">{{ valueText(current()!) }}</b>
                </div>
                <div class="cd-band">
                  <span class="cd-code-l">كود الخصم</span>
                  <b class="cd-code" [style.font-size.px]="codeSize()">{{ current()!.code }}</b>
                </div>
                <div class="cd-band-foot">
                  <div class="cd-band-txt">
                    <span class="cd-dates">{{ datesText() }}</span>
                    <span class="cd-site-in">{{ site }}</span>
                  </div>
                  <div class="cd-band-qr">
                    <img class="cd-qr" src="img/qr-app.png" alt="QR" />
                    <span class="cd-scan">امسح واشتري</span>
                  </div>
                </div>
                <span class="cd-foot">اكتب الكود في صفحة الأوردر</span>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class AdminCouponCards {
  readonly cfg = inject(AdminConfig);
  private readonly toast = inject(Toast);

  readonly site = SITE;
  readonly designs: { id: Design; name: string }[] = [
    { id: 'ticket', name: 'تيكت مايل' },
    { id: 'wedge', name: 'وتد نبيتي' },
    { id: 'flat', name: 'فلات دهبي' },
    { id: 'band', name: 'شريطة كود' },
    { id: 'classic', name: 'فلات كلاسيك' },
  ];

  readonly design = signal<Design>('ticket');
  readonly pickedId = signal('');
  readonly busy = signal(false);

  readonly current = computed(() => {
    const id = this.pickedId();
    if (!id) return null;
    return this.cfg.coupons().find((c) => c.id === id) ?? null;
  });

  readonly stage = viewChild<ElementRef<HTMLElement>>('stage');
  readonly scale = signal(1);
  readonly stageH = computed(() => Math.round(675 * this.scale()) + 34);

  constructor() {
    void this.cfg.load();
    const seen = new WeakSet<HTMLElement>();
    effect(() => {
      const el = this.stage()?.nativeElement;
      if (!el || seen.has(el)) return;
      seen.add(el);
      const fit = () => {
        const w = el.clientWidth || 0;
        if (w > 0) this.scale.set(Math.min(1, Math.round(((w - 6) / 540) * 1000) / 1000));
      };
      fit();
      new ResizeObserver(fit).observe(el);
    });
  }

  val(e: Event): string {
    return (e.target as HTMLInputElement | HTMLSelectElement).value;
  }

  /** الكود الطويل بيصغّر لوحده عشان ما يطلعش بره التصميم ولا يزحم الـ QR. */
  codeSize(): number {
    const len = (this.current()?.code ?? '').length;
    if (len <= 8) return 44;
    if (len <= 12) return 30;
    if (len <= 16) return 19;
    if (len <= 20) return 16;
    if (len <= 26) return 13;
    return 11;
  }

  valueText(c: { type?: string; value?: number }): string {
    const v = Number(c.value ?? 0);
    return c.type === 'fixed' ? `${n(v)} ج.م` : `${n(v)}%`;
  }

  monthName(): string {
    const m = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return m[new Date().getMonth()];
  }

  datesText(): string {
    const c = this.current();
    const exp = (c as { expires_at?: string } | null)?.expires_at;
    if (!exp) return 'لفترة محدودة';
    const d = new Date(exp);
    if (isNaN(d.getTime())) return 'لفترة محدودة';
    return `يسري حتى ${n(d.getDate())} ${this.monthName()}`;
  }

  async download() {
    if (this.busy() || !this.current()) return;
    this.busy.set(true);
    try {
      const el = document.querySelector('.cd-sheet') as HTMLElement | null;
      if (!el) throw new Error('مفيش تصميم');
      const { toBlob } = await import('html-to-image');
      const prevZoom = el.style.zoom;
      el.style.zoom = '1';
      const blob = await toBlob(el, { pixelRatio: 1080 / el.offsetWidth, backgroundColor: '#4A0510' });
      if (!blob) throw new Error('التصدير فشل');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${this.current()!.code}-${this.design()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      el.style.zoom = prevZoom;
      this.toast.show('تم تنزيل الصورة');
    } catch (e) {
      this.toast.show(e instanceof Error ? e.message : 'التصدير فشل');
    } finally {
      const el2 = document.querySelector('.cd-sheet') as HTMLElement | null;
      if (el2) el2.style.zoom = '';
      this.busy.set(false);
    }
  }
}
