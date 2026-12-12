import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { AdminData } from './admin-data';
import { supabase } from '../core/supabase';
import { Toast } from '../core/toast';

const SITE = 'https://briski-eg.vercel.app';

/** مقاس الورقة: A4 بالطول عند 150 نقطة/بوصة. */
const W = 1080;
const H = 1350;
const M = 80;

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
    void this.loadPhotoFromRecord();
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

  monthName(): string {
    const m = [
      'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
      'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
    ];
    return m[new Date().getMonth()];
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
      // صور الـstorage بتيجي من دومين تاني: لازم CORS عشان الـcanvas يفضل ينفع يتصدّر
      if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';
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

  /** صورة العميل بتيجي من سجله في الداتابيز، ولو مفيش نستخدم الكاش المحلي. */
  private async loadPhotoFromRecord(): Promise<void> {
    if (!supabase) return;
    try {
      const { data } = await supabase
        .from('customer_photos')
        .select('url')
        .eq('phone', this.last10())
        .maybeSingle();
      const url = (data as { url?: string } | null)?.url;
      if (url && url !== this.photo()) {
        this.photo.set(url);
        await this.redraw();
      }
    } catch {
      /* السجل مش موجود — نكمل بالكاش */
    }
  }

  private async redraw(): Promise<void> {
    await this.loadPhoto();
    // نلغي البصمة عشان الرسمة القديمة (من غير صورة) ما تمنعش إعادة الرسم بالصورة
    this.drawnFor = '';
    this.draw();
  }

  /**
   * الرسم كله على ورقة ١٠٨٠×١٣٥٠ زي المرجع بالظبط.
   * كل الإحداثيات نِسَب من الورقة، مقاسة من صورة المرجع (docs/poster-mockup.md):
   * عمود النص مرساة على الهامش الشمال، والصورة الدائرية على اليمين.
   */
  private draw(): void {
    const canvas = this.cv()?.nativeElement;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const name = this.name();
    const count = String(this.count());
    const stamp = `${name}|${count}|${this.photo() ? 'p' : 'n'}|${this.qrUrl ? 'q' : '-'}|v2`;
    if (stamp === this.drawnFor) return;
    this.drawnFor = stamp;

    g.clearRect(0, 0, W, H);
    g.fillStyle = CREAM;
    g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic';

    const L = M;                 // الهامش الشمال (0.074)
    const R = W - M;             // الهامش اليمين (0.926)
    const y = (f: number) => Math.round(H * f);

    // «عميل الشهر · ديسمبر» شمال فوق
    g.direction = 'rtl';
    g.textAlign = 'left';
    g.fillStyle = '#6b4a2a';
    g.font = '700 32px Cairo, system-ui, sans-serif';
    g.fillText(`عميل الشهر · ${this.monthName()}`, L, y(0.104));

    // اللوجو يمين فوق — حرفه اليمين على نفس خط الهامش
    if (this.logo) {
      const lh = y(0.052);
      const lw = (this.logo.width / this.logo.height) * lh;
      g.drawImage(this.logo, R - lw, y(0.052), lw, lh);
    }

    // الصورة الدائرية يمين
    const r = Math.round(W * 0.146);
    const cx = Math.round(W * 0.781);
    const cy = Math.round(H * 0.2795);
    g.beginPath();
    g.arc(cx, cy, r + 10, 0, Math.PI * 2);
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
      // قص مربع من نص الصورة (cover) عشان متتمطش
      const im = this.photoImg;
      const side = Math.min(im.width, im.height);
      const sx = (im.width - side) / 2;
      // لو الصورة طويلة بناخد المربع من فوق شوية عشان الوش ميتقصش
      const sy = (im.height - side) * 0.28;
      g.drawImage(im, sx, sy, side, side, cx - r, cy - r, r * 2, r * 2);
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
    g.lineWidth = 6;
    g.stroke();

    // «عميل بريسكي المميز» شمال
    g.direction = 'rtl';
    g.textAlign = 'left';
    g.fillStyle = BROWN;
    g.font = '700 26px Cairo, system-ui, sans-serif';
    g.fillText('عميل بريسكي المميز', L, y(0.213));

    // الاسم الكبير — بيصغّر لوحده لو طويل، ومايتعداش حدود عمود النص
    const nameMaxW = Math.round(W * 0.47);
    let size = 106;
    g.fillStyle = WINE;
    while (size > 44) {
      g.font = `900 ${size}px Cairo, system-ui, sans-serif`;
      if (g.measureText(name).width <= nameMaxW) break;
      size -= 4;
    }
    g.font = `900 ${size}px Cairo, system-ui, sans-serif`;
    g.fillText(name, L, y(0.316));

    // «أكثر عميل طلب من الموقع»
    g.fillStyle = BROWN;
    g.font = '700 32px Cairo, system-ui, sans-serif';
    g.fillText('أكثر عميل طلب من الموقع', L, y(0.453));

    // الخط الذهبي السميك
    g.fillStyle = '#ab8820';
    g.fillRect(L, Math.round(H * 0.489), R - L, 8);

    // الرقم الكبير + «أوردر على الموقع» على اليمين
    const countBase = y(0.624);
    let cSize = 168;
    g.fillStyle = WINE;
    g.font = `900 ${cSize}px Cairo, system-ui, sans-serif`;
    const numW = g.measureText(count).width;
    g.textAlign = 'right';
    g.fillText(count, R, countBase);
    g.font = '800 40px Cairo, system-ui, sans-serif';
    g.fillText('أوردر على الموقع', R - numW - 24, countBase);

    // الشكر والهدية
    g.fillStyle = INK;
    g.font = '700 32px Cairo, system-ui, sans-serif';
    g.fillText('شكراً إنك معانا من أول يوم.', R, y(0.699));
    g.fillText('خصم ٢٠٪ على أوردرك الجاي هدية مننا.', R, y(0.735));

    // الـQR شمال تحت
    if (this.qrUrl) {
      const qr = new Image();
      qr.onload = () => {
        const qs = Math.round(W * 0.131);
        g.fillStyle = '#ffffff';
        g.fillRect(L, y(0.807), qs, qs);
        g.drawImage(qr, L + 8, y(0.807) + 8, qs - 16, qs - 16);
      };
      qr.src = this.qrUrl;
    }

    // اللينك يمين تحت
    g.direction = 'ltr';
    g.textAlign = 'right';
    g.fillStyle = BROWN;
    g.font = '700 30px Cairo, system-ui, sans-serif';
    g.fillText('briski-eg.vercel.app', R, y(0.936));
  }

  /** رفع صورة العميل: بتتخزن في storage وبترتبط برقمه في customer_photos. */
  async uploadPhoto(file: File): Promise<string | null> {
    if (!supabase) return null;
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${this.last10()}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('customer-photos').upload(path, file, {
      upsert: true,
      contentType: file.type || 'image/jpeg',
    });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from('customer-photos').getPublicUrl(path);
    const url = data.publicUrl;
    await supabase
      .from('customer_photos')
      .upsert({ phone: this.last10(), url, updated_at: new Date().toISOString() }, { onConflict: 'phone' });
    return url;
  }

  pickPhoto(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      this.toast.show('الصورة كبيرة — اختار صورة أصغر من ٦ ميجا');
      return;
    }
    this.busy.set(true);
    void this.uploadPhoto(file)
      .then(async (url) => {
        if (url) {
          this.photo.set(url);
          try {
            localStorage.setItem(this.key(), url);
          } catch {
            /* الكاش مش مهم لو اتحفظت في السجل */
          }
        }
        await this.redraw();
        this.toast.show('صورة العميل اتحفظت');
      })
      .catch((err) => {
        // لو الرفع فشل، نعرض الصورة محليًا على الأقل
        const reader = new FileReader();
        reader.onload = () => {
          this.photo.set(String(reader.result || ''));
          void this.redraw();
        };
        reader.readAsDataURL(file);
        this.toast.show(err instanceof Error ? err.message : 'الرفع فشل — الصورة اتعرضت بس مش محفوظة');
      })
      .finally(() => this.busy.set(false));
  }

  clearPhoto(): void {
    this.photo.set(null);
    try {
      localStorage.removeItem(this.key());
    } catch {
      /* ignore */
    }
    if (supabase) {
      void supabase.from('customer_photos').delete().eq('phone', this.last10());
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
      doc.setFillColor(251, 243, 228);
      doc.rect(0, 0, 210, 297, 'F');
      const iw = 210;
      const ih = (c.height / c.width) * iw;
      doc.addImage(c.toDataURL('image/jpeg', 0.96), 'JPEG', 0, (297 - ih) / 2, iw, ih);
      doc.save(`briski-${this.phone()}-poster.pdf`);
      this.toast.show('تم تنزيل الـ PDF');
    } catch (e) {
      this.toast.show(e instanceof Error ? e.message : 'التصدير فشل');
    } finally {
      this.busy.set(false);
    }
  }
}
