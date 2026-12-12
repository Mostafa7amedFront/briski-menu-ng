import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { AdminData, AdminOrder } from './admin-data';
import { supabase } from '../core/supabase';
import { Toast } from '../core/toast';

const SITE = 'https://briski-eg.vercel.app';
/** مقاس الشيت: نسبة A4 بالطول (1 : 1.414) عند 900 بكسل عرض. */
const W = 900;
const H = 1272;

/** أرقام عربية-هندية للبوستر (باقي اللوحة بتكتب أرقام لاتينية). */
const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
function ar(v: number | string): string {
  return String(v ?? '').replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]);
}

/**
 * بوستر «عميل الشهر»: ورقة A4 بالطول، بتتطبع أو تنزل PNG/PDF.
 * الصورة الشخصية بتتخزن في المتصفح (localStorage) على رقم العميل، ولو مفيش
 * صورة بيطلع رمز شخص جاهز، والبوستر بيبان كامل في الحالتين.
 */
@Component({
  selector: 'app-admin-poster',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>بوستر عميل الشهر</h1>
          <p class="adm-sub">معاينة قبل التنزيل، وتنزيل PNG أو PDF بمقاس A4.</p>
        </div>
        <div class="ps-acts">
          <label class="adm-btn ghost sm" style="cursor:pointer">
            صورة العميل
            <input type="file" accept="image/*" hidden (change)="pickPhoto($event)" />
          </label>
          @if (photo()) {
            <button class="adm-btn ghost sm" type="button" (click)="clearPhoto()">شيل الصورة</button>
          }
          <button class="adm-btn primary sm" type="button" [disabled]="busy()" (click)="png()">
            {{ busy() ? 'بيتنزّل…' : 'تنزيل PNG' }}
          </button>
          <button class="adm-btn primary sm" type="button" [disabled]="busy()" (click)="pdf()">
            تنزيل PDF
          </button>
          <a class="adm-btn ghost sm" routerLink="/admin/customers">رجوع</a>
        </div>
      </div>

      <div class="ps-stage" #stage [style.height.px]="size.H * scale()">
        <div class="ps-sheet" #sheet [style.transform]="'scale(' + scale() + ')'">
          <div class="ps-head">
            <img class="ps-mark" src="img/logo-wine.png" alt="بريسكي" />
            <span class="ps-month">عميل الشهر · {{ monthYear() }}</span>
          </div>

          <div class="ps-top">
            <div class="ps-av">
              @if (photo()) {
                <img [src]="photo()" alt="" />
              } @else {
                <svg viewBox="0 0 24 24" width="96" height="96" fill="currentColor" aria-hidden="true">
                  <path d="M12 12a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4zM4 21.4c0-3.8 3.6-6.4 8-6.4s8 2.6 8 6.4z" />
                </svg>
              }
            </div>
            <span class="ps-label">عميل بريسكي المميز</span>
          </div>

          <h2 class="ps-name">{{ name() }}</h2>
          <p class="ps-sub">أكثر عميل طلب من الموقع</p>

          <div class="ps-rule"></div>

          <div class="ps-count">
            <b>{{ count() }}</b>
            <span>أوردر على الموقع</span>
          </div>

          <p class="ps-thanks">شكراً إنك معانا من أول يوم.<br />خصم ٢٠٪ على أوردرك الجاي هدية مننا.</p>

          <div class="ps-foot">
            <span class="ps-site" dir="ltr">briski-eg.vercel.app</span>
            @if (qr()) {
              <img class="ps-qr" [src]="qr()" alt="QR" />
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AdminPoster {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(AdminData);
  private readonly toast = inject(Toast);
  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');

  readonly busy = signal(false);
  readonly scale = signal(1);
  readonly photo = signal<string | null>(null);
  readonly qr = signal<string | null>(null);

  readonly phone = computed(() => String(this.route.snapshot.paramMap.get('phone') || ''));

  /** آخر ١٠ أرقام: الرقم ممكن يتخزن بصيغ مختلفة (0…، +20…، 20…). */
  private last10(): string {
    return this.phone().replace(/\D/g, '').slice(-10);
  }

  readonly orders = computed(() => {
    const key = this.last10();
    return this.data.orders().filter((o) => (o.phone || '').replace(/\D/g, '').slice(-10) === key);
  });

  readonly name = computed(() => this.orders()[0]?.customer_name || 'عميل بريسكي');
  readonly total = signal<number | null>(null);
  readonly count = computed(() => ar(this.total() ?? this.orders().length));

  monthYear(): string {
    const m = [
      'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
      'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
    ];
    const d = new Date();
    return `${m[d.getMonth()]} ${ar(d.getFullYear())}`;
  }

  /** العدد الحقيقي من الداتابيز: قايمة الطلبات في اللوحة بقت صفحة صفحة. */
  private async loadCount(rows?: AdminOrder[]): Promise<void> {
    const fromList = (rows ?? this.data.orders()).filter(
      (o) => (o.phone || '').replace(/\D/g, '').slice(-10) === this.last10()
    ).length;
    let best = fromList;
    if (supabase) {
      try {
        const { count } = await supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .like('phone', '%' + this.last10());
        if (typeof count === 'number') best = Math.max(best, count);
      } catch {
        /* اللستة كفاية */
      }
    }
    if (best > 0) this.total.set(best);
  }

  private key(): string {
    return 'briski-poster-photo:' + this.phone().replace(/\D/g, '');
  }

  constructor() {
    try {
      this.photo.set(localStorage.getItem(this.key()));
    } catch {
      /* المتصفح ممكن يمنع التخزين */
    }
    void this.makeQr();
    void this.loadCount();
    // لما الطلبات تتحمّل في اللوحة، بنعيد الحساب وناخد الأكبر (الداتابيز أو اللستة)
    effect(() => {
      const rows = this.data.orders();
      if (!rows.length) return;
      void this.loadCount(rows);
    });
    const seen = new WeakSet<HTMLElement>();
    effect(() => {
      const el = this.stage()?.nativeElement;
      if (!el || seen.has(el)) return;
      seen.add(el);
      const fit = () => {
        const w = el.clientWidth || 0;
        if (w > 0) this.scale.set(Math.min(1, Math.round(((w - 8) / W) * 1000) / 1000));
      };
      fit();
      new ResizeObserver(fit).observe(el);
    });
  }

  private async makeQr(): Promise<void> {
    const opts = { margin: 1, width: 480, color: { dark: '#4A0510ff', light: '#ffffff00' } };
    try {
      const m = (await import('qrcode')) as unknown as Record<string, unknown>;
      const lib = (m['default'] ?? m) as Record<string, unknown>;
      const fn = (lib['toDataURL'] ?? m['toDataURL']) as
        | ((t: string, o?: unknown) => Promise<string>)
        | undefined;
      const url = fn ? await fn(SITE, opts) : '';
      this.qr.set(url || null);
    } catch (e) {
      console.error('poster-qr', e);
      this.qr.set(null);
    }
  }

  pickPhoto(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      this.toast.show('الصورة كبيرة — اختار صورة أصغر من ٤ ميجا');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      this.photo.set(url);
      try {
        localStorage.setItem(this.key(), url);
      } catch {
        this.toast.show('الصورة اتحطّت، بس المتصفح مش قادر يحفظها');
      }
    };
    reader.readAsDataURL(file);
  }

  clearPhoto(): void {
    this.photo.set(null);
    try {
      localStorage.removeItem(this.key());
    } catch {
      /* ignore */
    }
  }

  private async render(): Promise<HTMLCanvasElement> {
    const el = document.querySelector('.ps-sheet') as HTMLElement | null;
    if (!el) throw new Error('مفيش بوستر');
    const { toCanvas } = await import('html-to-image');
    const prev = el.style.transform;
    el.style.transform = 'none';
    const canvas = await toCanvas(el, {
      pixelRatio: 1240 / el.offsetWidth,
      backgroundColor: '#FBF3E4',
    });
    el.style.transform = prev;
    return canvas;
  }

  async png(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const canvas = await this.render();
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `briski-${this.phone()}-poster.png`;
      a.click();
      this.toast.show('تم تنزيل الصورة');
    } catch (e) {
      this.toast.show(e instanceof Error ? e.message : 'التصدير فشل');
    } finally {
      this.busy.set(false);
    }
  }

  async pdf(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const canvas = await this.render();
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      doc.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, 297);
      doc.save(`briski-${this.phone()}-poster.pdf`);
      this.toast.show('تم تنزيل الـ PDF');
    } catch (e) {
      this.toast.show(e instanceof Error ? e.message : 'التصدير فشل');
    } finally {
      this.busy.set(false);
    }
  }

  protected readonly size = { W, H };
}
