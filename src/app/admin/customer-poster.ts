import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { AdminData } from './admin-data';
import { supabase } from '../core/supabase';
import { Toast } from '../core/toast';

const SITE = 'https://briski-eg.vercel.app';

/** مقاس الورقة: A4 بالطول عند 150 نقطة/بوصة. */
const W = 1240;
const H = 1754;
const M = 88;

const CREAM = '#fbf3e4';
const WINE = '#4a0510';
const GOLD = '#c9a227';
const GOLD_SOFT = '#e0bf55';
const BROWN = '#8a6a44';
const INK = '#5b3a24';

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const ar = (v: number | string): string => String(v ?? '').replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]);

/**
 * بوستر «عميل الشهر».
 *
 * كل حاجة بتترسم على canvas واحد: العربي بيتشكّل بمحرّك المتصفح نفسه،
 * والاسم والرقم بيتقاسوا بالبكسل قبل الرسم عشان ما يلمسوش الهامش،
 * واللي بيتشاف على الشاشة هو نفس اللي بينزل PNG أو PDF بالظبط.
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

      <div class="ps-stage">
        <canvas #cv [width]="W" [height]="H" class="ps-canvas"></canvas>
      </div>
    </div>
  `,
})
export class AdminPoster {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(AdminData);
  private readonly toast = inject(Toast);
  private readonly cv = viewChild<ElementRef<HTMLCanvasElement>>('cv');

  readonly W = W;
  readonly H = H;
  readonly busy = signal(false);
  readonly photo = signal<string | null>(null);

  readonly phone = computed(() => String(this.route.snapshot.paramMap.get('phone') || ''));

  private last10(): string {
    return this.phone().replace(/\D/g, '').slice(-10);
  }

  /** طلبات العميل من نفس القايمة اللي اللوحة بتعرضها. */
  readonly orders = computed(() => {
    const key = this.last10();
    return this.data.orders().filter((o) => (o.phone || '').replace(/\D/g, '').slice(-10) === key);
  });

  /**
   * الاسم اللي بيتطبع: الأكثر تكراراً في طلبات العميل، ولو اتساوى ناخد الأحدث.
   * كده الاسم اللي كتبه بنفسه أكتر من مرة هو اللي يظهر، مش أول اسم اتكتب بالغلط.
   */
  readonly name = computed(() => {
    const tally = new Map<string, number>();
    for (const o of this.orders()) {
      const n = (o.customer_name || '').trim();
      if (n) tally.set(n, (tally.get(n) || 0) + 1);
    }
    let best = '';
    let hits = 0;
    for (const o of this.orders()) {
      const n = (o.customer_name || '').trim();
      const c = tally.get(n) || 0;
      if (n && c > hits) { hits = c; best = n; }
    }
    return best || 'عميل بريسكي';
  });
  /** العدد النهائي: الأكبر بين اللستة اللي متحمّلة والعدّ من الداتابيز. */
  private readonly dbCount = signal(0);
  readonly count = computed(() => Math.max(this.orders().length, this.dbCount()));

  private qrUrl: string | null = null;
  private logo: HTMLImageElement | null = null;
  private photoImg: HTMLImageElement | null = null;
  private drawnFor = '';

  constructor() {
    try {
      this.photo.set(localStorage.getItem(this.key()));
    } catch {
      /* ignore */
    }
    void this.prepare();
    void this.loadCount();
    // أول ما الكانفس يظهر أو الطلبات توصل، بنرسم
    effect(() => {
      this.cv();
      this.orders();
      this.photo();
      this.draw();
    });
  }

  /** عدّ الطلبات من الداتابيز بنفس آخر ١٠ أرقام. */
  private async loadCount(): Promise<void> {
    if (!supabase) return;
    try {
      const { count } = await supabase
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .like('phone', '%' + this.last10());
      if (typeof count === 'number' && count > this.dbCount()) this.dbCount.set(count);
    } catch {
      /* اللستة كفاية */
    }
  }

  private key(): string {
    return 'briski-poster-photo:' + this.last10();
  }

  monthYear(): string {
    const m = [
      'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
      'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
    ];
    const d = new Date();
    return `${m[d.getMonth()]} ${ar(d.getFullYear())}`;
  }

  private async prepare(): Promise<void> {
    // الخط لازم يكون محمّل قبل الرسم، وإلا القياس يطلع غلط
    try {
      await (document as unknown as { fonts?: { ready: Promise<unknown> } }).fonts?.ready;
    } catch {
      /* ignore */
    }
    this.logo = await this.loadImg('img/logo-wine.png');
    this.qrUrl = await this.makeQr();
    await this.loadPhoto();
    this.draw();
  }

  private loadImg(src: string): Promise<HTMLImageElement | null> {
    return new Promise((done) => {
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = () => done(null);
      img.src = src;
    });
  }

  private async makeQr(): Promise<string | null> {
    const opts = { margin: 1, width: 520, color: { dark: WINE + 'ff', light: '#ffffff00' } };
    try {
      const m = (await import('qrcode')) as unknown as Record<string, unknown>;
      const lib = (m['default'] ?? m) as Record<string, unknown>;
      const fn = (lib['toDataURL'] ?? m['toDataURL']) as
        | ((t: string, o?: unknown) => Promise<string>)
        | undefined;
      return fn ? await fn(SITE, opts) : null;
    } catch {
      return null;
    }
  }

  private async loadPhoto(): Promise<void> {
    const src = this.photo();
    this.photoImg = src ? await this.loadImg(src) : null;
  }

  private async redraw(): Promise<void> {
    await this.loadPhoto();
    this.draw();
  }

  /** الرسم كله: كل الإحداثيات بالبكسل على ورقة ١٢٤٠×١٧٥٤. */
  private draw(): void {
    const canvas = this.cv()?.nativeElement;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const name = this.name();
    const count = ar(this.count());
    const stamp = `${name}|${count}|${this.photo() ? 'p' : 'n'}|${this.qrUrl ? 'q' : '-'}`;
    if (stamp === this.drawnFor) return;
    this.drawnFor = stamp;

    g.clearRect(0, 0, W, H);
    g.fillStyle = CREAM;
    g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic';
    g.direction = 'rtl';

    // اللوجو يمين فوق
    if (this.logo) {
      const lh = 92;
      const lw = (this.logo.width / this.logo.height) * lh;
      g.drawImage(this.logo, W - M - lw, M, lw, lh);
    }

    // عميل الشهر · ديسمبر ٢٠٢٦ (شمال فوق)
    g.direction = 'ltr';
    g.textAlign = 'left';
    g.fillStyle = '#6b4a2a';
    g.font = '700 40px Cairo, system-ui, sans-serif';
    g.fillText(`عميل الشهر · ${this.monthYear()}`, M, M + 62);

    // التسمية شمال، والصورة يمين
    g.direction = 'rtl';
    g.textAlign = 'right';
    g.fillStyle = BROWN;
    g.font = '700 42px Cairo, system-ui, sans-serif';
    g.fillText('عميل بريسكي المميز', M + 520, M + 250);

    const r = 168;
    const cx = W - M - r - 20;
    const cy = M + 200 + r;
    g.beginPath();
    g.arc(cx, cy, r + 18, 0, Math.PI * 2);
    g.strokeStyle = '#e6d3a8';
    g.lineWidth = 3;
    g.stroke();
    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#fdf8ee';
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
    if (this.photoImg) {
      g.drawImage(this.photoImg, cx - r, cy - r, r * 2, r * 2);
    } else {
      g.fillStyle = WINE;
      g.beginPath();
      g.arc(cx, cy - r * 0.22, r * 0.28, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(cx, cy + r * 0.55, r * 0.55, r * 0.42, 0, Math.PI, 0);
      g.fill();
    }
    g.restore();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.strokeStyle = GOLD;
    g.lineWidth = 7;
    g.stroke();

    // الاسم: بيصغّر لوحده لغاية ما يدخل جوه الهامش
    const maxW = W - M * 2 - 24;
    let size = 132;
    g.textAlign = 'right';
    g.fillStyle = WINE;
    while (size > 46) {
      g.font = `900 ${size}px Cairo, system-ui, sans-serif`;
      if (g.measureText(name).width <= maxW) break;
      size -= 4;
    }
    g.font = `900 ${size}px Cairo, system-ui, sans-serif`;
    const nameY = cy + r + 168;
    g.fillText(name, W - M - 4, nameY);

    // «أكثر عميل طلب من الموقع»
    g.fillStyle = BROWN;
    g.font = '700 46px Cairo, system-ui, sans-serif';
    g.fillText('أكثر عميل طلب من الموقع', W - M, nameY + 84);

    // الخط الذهبي
    const ruleY = nameY + 156;
    const grad = g.createLinearGradient(M, 0, W - M, 0);
    grad.addColorStop(0, GOLD_SOFT);
    grad.addColorStop(1, GOLD);
    g.fillStyle = grad;
    g.fillRect(M, ruleY, maxW, 10);

    // الرقم الكبير + الوصف
    const countY = ruleY + 232;
    let cSize = 210;
    g.fillStyle = WINE;
    g.font = `900 ${cSize}px Cairo, system-ui, sans-serif`;
    const numW = g.measureText(count).width;
    g.textAlign = 'right';
    g.fillText(count, W - M, countY);
    g.font = '800 54px Cairo, system-ui, sans-serif';
    g.fillStyle = WINE;
    g.fillText('أوردر على الموقع', W - M - numW - 28, countY);

    // الشكر والهدية
    g.fillStyle = INK;
    g.font = '700 44px Cairo, system-ui, sans-serif';
    g.fillText('شكراً إنك معانا من أول يوم.', W - M, countY + 118);
    g.fillText('خصم ٢٠٪ على أوردرك الجاي هدية مننا.', W - M, countY + 182);

    // الـ QR شمال تحت، واللينك يمين تحت
    if (this.qrUrl) {
      const qr = new Image();
      qr.onload = () => {
        const qs = 236;
        g.fillStyle = '#ffffff';
        g.fillRect(M, H - M - qs, qs, qs);
        g.drawImage(qr, M + 10, H - M - qs + 10, qs - 20, qs - 20);
      };
      qr.src = this.qrUrl;
    }
    g.direction = 'ltr';
    g.textAlign = 'right';
    g.fillStyle = BROWN;
    g.font = '700 40px Cairo, system-ui, sans-serif';
    g.fillText('briski-eg.vercel.app', W - M, H - M - 6);
  }

  pickPhoto(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      this.toast.show('الصورة كبيرة — اختار صورة أصغر من ٦ ميجا');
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
      void this.redraw();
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
    void this.redraw();
  }

  private canvasNow(): HTMLCanvasElement | null {
    return this.cv()?.nativeElement ?? null;
  }

  async png(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const c = this.canvasNow();
      if (!c) throw new Error('مفيش بوستر');
      const a = document.createElement('a');
      a.href = c.toDataURL('image/png');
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
      const c = this.canvasNow();
      if (!c) throw new Error('مفيش بوستر');
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      doc.addImage(c.toDataURL('image/jpeg', 0.96), 'JPEG', 0, 0, 210, 297);
      doc.save(`briski-${this.phone()}-poster.pdf`);
      this.toast.show('تم تنزيل الـ PDF');
    } catch (e) {
      this.toast.show(e instanceof Error ? e.message : 'التصدير فشل');
    } finally {
      this.busy.set(false);
    }
  }
}
