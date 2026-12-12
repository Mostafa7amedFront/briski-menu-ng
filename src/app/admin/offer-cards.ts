import { Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminData, AdminOffer } from './admin-data';
import { Toast } from '../core/toast';

const SITE = 'https://briski-eg.vercel.app';

/** مقاس المنشور: ١٠٨٠×١٣٥٠ (نفس مقاس البوستات). */
const W = 1080;
const H = 1350;
const M = 48;

const WINE = '#630716';
const GOLD = '#f2a71b';
const CREAM = '#fbf4e8';
const LINE = '#f0e0c6';
const MUTED = '#6b5b4b';
const OLD = '#a4917c';
const WHITE = '#ffffff';

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const ar = (v: number | string): string => String(v ?? '').replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]);

type Mode = 'one' | 'all';

/**
 * تصميمات العروض — نسختين بنفس شكل كارت العرض في المنيو:
 *  ١) عرض واحد على منشور كامل.
 *  ٢) كل العروض مع بعض في منشور واحد.
 *
 * كل حاجة بتترسم على canvas، فالعربي بيتشكّل بمحرّك المتصفح، واللي بيتشاف
 * على الشاشة هو نفسه اللي بينزل صورة بالظبط.
 */
@Component({
  selector: 'app-admin-offer-cards',
  imports: [RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>تصميمات العروض</h1>
          <p class="adm-sub">نسختين: عرض واحد لوحده، وكل العروض مع بعض. الصورة بتنزل جاهزة للنشر.</p>
        </div>
        <div class="oc-acts">
          <button class="adm-btn ghost sm" type="button" [class.on]="mode() === 'one'" (click)="mode.set('one')">
            عرض واحد
          </button>
          <button class="adm-btn ghost sm" type="button" [class.on]="mode() === 'all'" (click)="mode.set('all')">
            كل العروض
          </button>
          <button class="adm-btn primary sm" type="button" [disabled]="busy()" (click)="png()">
            {{ busy() ? 'بيتنزّل…' : 'تنزيل الصورة' }}
          </button>
          <a class="adm-btn ghost sm" routerLink="/admin/offers">رجوع</a>
        </div>
      </div>

      @if (mode() === 'one') {
        <div class="oc-pick">
          <label class="adm-fld">
            <span>العرض</span>
            <select class="adm-select" [value]="pick()" (change)="pick.set(val($event))">
              @for (o of data.offers(); track o.id) {
                <option [value]="o.id">{{ o.title }}</option>
              }
            </select>
          </label>
        </div>
      }

      <div class="oc-stage">
        <canvas #cv [width]="W" [height]="H" class="oc-canvas"></canvas>
      </div>
    </div>
  `,
})
export class AdminOfferCards {
  private readonly data = inject(AdminData);
  private readonly toast = inject(Toast);
  private readonly cv = viewChild<ElementRef<HTMLCanvasElement>>('cv');

  readonly W = W;
  readonly H = H;
  readonly mode = signal<Mode>('one');
  readonly pick = signal('');
  readonly busy = signal(false);

  private qrUrl: string | null = null;
  private imgs = new Map<string, HTMLImageElement | null>();
  private ready = false;

  constructor() {
    this.data.ensure();
    void this.prepare();
    effect(() => {
      this.cv();
      this.mode();
      this.data.offers();
      this.pick();
      if (this.ready) this.draw();
    });
  }

  val(e: Event): string {
    return (e.target as HTMLSelectElement).value;
  }

  private current(): AdminOffer | null {
    const list = this.data.offers();
    if (!list.length) return null;
    return list.find((o) => o.id === this.pick()) ?? list[0];
  }

  private async prepare(): Promise<void> {
    try {
      await (document as unknown as { fonts?: { ready: Promise<unknown> } }).fonts?.ready;
    } catch {
      /* ignore */
    }
    this.qrUrl = await this.makeQr();
    await this.loadImgs();
    this.ready = true;
    this.draw();
  }

  private async makeQr(): Promise<string | null> {
    const opts = { margin: 1, width: 480, color: { dark: WINE + 'ff', light: '#ffffff00' } };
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

  /** الصور بتتحمّل كـ blob عشان الكانفس يفضل نضيف ويقدر يصدّر. */
  private async loadImgs(): Promise<void> {
    const urls = new Set<string>();
    for (const o of this.data.offers()) if (o.image_url) urls.add(o.image_url);
    urls.add('img/logo-white.png');
    for (const u of urls) {
      if (this.imgs.has(u)) continue;
      this.imgs.set(u, await this.loadImg(u));
    }
  }

  private loadImg(url: string): Promise<HTMLImageElement | null> {
    return new Promise((done) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => done(img);
      img.onerror = () => done(null);
      img.src = url;
    });
  }



  // ===== أدوات رسم =====

  private rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rad = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rad, y);
    g.lineTo(x + w - rad, y);
    g.quadraticCurveTo(x + w, y, x + w, y + rad);
    g.lineTo(x + w, y + h - rad);
    g.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    g.lineTo(x + rad, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - rad);
    g.lineTo(x, y + rad);
    g.quadraticCurveTo(x, y, x + rad, y);
    g.closePath();
  }

  private clip(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    g.save();
    this.rr(g, x, y, w, h, r);
    g.clip();
  }

  /** بيصغّر الخط لغاية ما النص يدخل في العرض. */
  private fit(g: CanvasRenderingContext2D, text: string, maxW: number, size: number, min: number, weight = 900): number {
    let s = size;
    while (s > min) {
      g.font = `${weight} ${s}px Cairo, system-ui, sans-serif`;
      if (g.measureText(text).width <= maxW) break;
      s -= 2;
    }
    return s;
  }

  /** بيلف النص على كام سطر، وآخر سطر بيتقصّر بـ«…». */
  private wrap(g: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (g.measureText(t).width <= maxW) cur = t;
      else {
        if (cur) lines.push(cur);
        cur = w;
        if (lines.length === maxLines) break;
      }
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    if (lines.length === maxLines) {
      let last = lines[maxLines - 1];
      const all = lines.join(' ');
      if (all.split(/\s+/).length < words.length) {
        while (last.length > 2 && g.measureText(last + '…').width > maxW) last = last.slice(0, -1);
        lines[maxLines - 1] = last + '…';
      }
    }
    return lines;
  }

  private pill(
    g: CanvasRenderingContext2D,
    text: string,
    rightX: number,
    y: number,
    fill: string,
    color: string,
    size: number,
    h: number
  ): void {
    g.font = `900 ${size}px Cairo, system-ui, sans-serif`;
    const tw = g.measureText(text).width;
    const w = tw + size * 2;
    g.fillStyle = fill;
    this.rr(g, rightX - w, y, w, h, h / 2);
    g.fill();
    g.fillStyle = color;
    g.textAlign = 'right';
    g.fillText(text, rightX - size, y + h / 2 + size * 0.36);
  }

  private footer(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    this.clip(g, x, y, w, h, r);
    g.fillStyle = WINE;
    g.fillRect(x, y, w, h);
    if (this.qrUrl) {
      const qs = h - 28;
      g.fillStyle = WHITE;
      this.rr(g, x + 20, y + 14, qs, qs, 10);
      g.fill();
      const qr = this.imgs.get('__qr__');
      if (qr) g.drawImage(qr, x + 20 + 6, y + 14 + 6, qs - 12, qs - 12);
    }
    g.direction = 'rtl';
    g.textAlign = 'right';
    g.fillStyle = WHITE;
    g.font = `900 ${Math.round(h * 0.26)}px Cairo, system-ui, sans-serif`;
    g.fillText('امسح الكود واطلب', x + w - 26, y + h * 0.45);
    g.fillStyle = '#e7c9b0';
    g.font = `700 ${Math.round(h * 0.19)}px Cairo, system-ui, sans-serif`;
    g.fillText('briski-eg.vercel.app', x + w - 26, y + h * 0.78);
    g.restore();
  }

  private base(g: CanvasRenderingContext2D): void {
    g.clearRect(0, 0, W, H);
    g.fillStyle = CREAM;
    g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic';
    g.direction = 'rtl';
  }

  /**
   * كارت العرض — نسخة طبق الأصل من الكارت اللي اختاره:
   * شريط نبيتي فوق فيه اللوجو الأبيض في النص، سطر دهبي «عرض بريسكي»، خطين دهبيين
   * رفيعين والاسم بينهم، سطر المكونات، السعر الكبير و«جنيه» دهبي تحته،
   * وشريط نبيتي تحت فيه الـQR على الشمال و«امسح الكود واطلب» في النص واللينك يمين.
   */
  private card(g: CanvasRenderingContext2D, o: AdminOffer, x: number, y: number, w: number, h: number): void {
    const cream = '#fbf4e8';
    const gold = '#c9a227';

    // الخلفية
    g.fillStyle = cream;
    g.fillRect(x, y, w, h);

    // الشريط العلوي واللوجو
    const headH = h * 0.125;
    g.fillStyle = WINE;
    g.fillRect(x, y, w, headH);
    const logo = this.imgs.get('__logo__');
    if (logo) {
      const lh = headH * 0.36;
      const lw = (logo.width / logo.height) * lh;
      g.drawImage(logo, x + (w - lw) / 2, y + (headH - lh) / 2, lw, lh);
    }

    g.direction = 'rtl';
    g.textAlign = 'center';

    // «عرض بريسكي»
    g.fillStyle = gold;
    g.font = `800 ${Math.round(h * 0.022)}px Cairo, system-ui, sans-serif`;
    g.fillText('عرض بريسكي', x + w / 2, y + h * 0.219);

    // الخطين والاسم بينهم
    const r1 = y + h * 0.269;
    const r2 = y + h * 0.38;
    const rx1 = x + w * 0.205;
    const rx2 = x + w * 0.795;
    g.fillStyle = gold;
    g.fillRect(rx1, r1, rx2 - rx1, Math.max(2, h * 0.0022));
    g.fillRect(rx1, r2, rx2 - rx1, Math.max(2, h * 0.0022));

    const title = (o.title || 'عرض بريسكي').trim();
    const tSize = this.fit(g, title, w * 0.62, Math.round(h * 0.1), 14);
    g.fillStyle = WINE;
    g.font = `900 ${tSize}px Cairo, system-ui, sans-serif`;
    g.fillText(title, x + w / 2, y + h * 0.355);

    // المكونات
    const itemsText = (o.items ?? []).map((i) => `${i.q} ${i.name}`).join(' + ') || 'من غير منتجات';
    const iSize = Math.round(h * 0.025);
    g.font = `700 ${iSize}px Cairo, system-ui, sans-serif`;
    g.fillStyle = '#6b4a2a';
    const lines = this.wrap(g, itemsText, w * 0.82, 2);
    let ly = y + h * 0.451;
    for (const ln of lines) {
      g.fillText(ln, x + w / 2, ly);
      ly += h * 0.047;
    }

    // السعر و«جنيه»
    g.fillStyle = WINE;
    g.font = `900 ${Math.round(h * 0.167)}px Cairo, system-ui, sans-serif`;
    g.fillText(String(Math.round(Number(o.price || 0))), x + w / 2, y + h * 0.668);
    g.fillStyle = gold;
    g.font = `900 ${Math.round(h * 0.043)}px Cairo, system-ui, sans-serif`;
    g.fillText('جنيه', x + w / 2, y + h * 0.714);

    // الشريط السفلي: مربع أبيض للـQR، وكلمة المسح واللينك في بلوك واحد في النص
    const footH = h * 0.215;
    const fy = y + h - footH;
    g.fillStyle = WINE;
    g.fillRect(x, fy, w, footH);

    const tile = h * 0.108;
    const tx = x + w * 0.055;
    const ty = fy + (footH - tile) / 2;
    g.fillStyle = WHITE;
    this.rr(g, tx, ty, tile, tile, Math.max(6, tile * 0.14));
    g.fill();
    const qr = this.imgs.get('__qr__');
    if (qr) {
      const pad = tile * 0.13;
      g.drawImage(qr, tx + pad, ty + pad, tile - pad * 2, tile - pad * 2);
    }

    g.direction = 'rtl';
    g.textAlign = 'center';
    g.fillStyle = WHITE;
    g.font = `900 ${Math.round(h * 0.024)}px Cairo, system-ui, sans-serif`;
    g.fillText('امسح الكود واطلب', x + w * 0.55, fy + footH * 0.44);
    g.fillStyle = '#e8d3a8';
    g.font = `700 ${Math.round(h * 0.019)}px Cairo, system-ui, sans-serif`;
    g.fillText('briski-eg.vercel.app', x + w * 0.55, fy + footH * 0.44 + h * 0.037);
  }

  private sheet(g: CanvasRenderingContext2D): void {
    this.base(g);
  }

  // ===== التصميم ١: عرض واحد =====
  private drawOne(g: CanvasRenderingContext2D, o: AdminOffer): void {
    this.sheet(g);
    this.card(g, o, 0, 0, W, H);
  }

  /** خلفية نبيتي بنقشة معينات خفيفة زي المرجع. */
  private pattern(g: CanvasRenderingContext2D): void {
    g.fillStyle = '#3d040d';
    g.fillRect(0, 0, W, H);
    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.045)';
    g.lineWidth = 2;
    const step = 46;
    for (let i = -H; i < W + H; i += step) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + H, H);
      g.stroke();
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i - H, H);
      g.stroke();
    }
    g.restore();
  }

  // ===== التصميم ٢: كل العروض =====
  private drawAll(g: CanvasRenderingContext2D, list: AdminOffer[]): void {
    this.pattern(g);

    // اللوجو في النص فوق
    const logo = this.imgs.get('__logo__');
    if (logo) {
      const lh = H * 0.058;
      const lw = (logo.width / logo.height) * lh;
      g.drawImage(logo, (W - lw) / 2, H * 0.048, lw, lh);
    }

    g.direction = 'rtl';
    g.textAlign = 'center';

    // «عروض بريسكي»
    g.fillStyle = '#e8c469';
    g.font = `900 ${Math.round(H * 0.06)}px Cairo, system-ui, sans-serif`;
    g.fillText('عروض بريسكي', W / 2, H * 0.196);

    // سطر تحت العنوان
    g.fillStyle = '#d9b98a';
    g.font = `700 ${Math.round(H * 0.022)}px Cairo, system-ui, sans-serif`;
    const n = list.length;
    const sub = n === 1 ? 'عرض واحد على الأكل · لحد ما الكمية تخلص' : n === 2 ? 'عرضين على الأكل · لحد ما الكمية تخلص' : 'ثلاث عروض على الأكل · لحد ما الكمية تخلص';
    g.fillText(sub, W / 2, H * 0.25);

    const x1 = W * 0.057;
    const x2 = W * 0.943;
    const rows = Math.min(list.length, 3);
    const bandTop = H * 0.296;
    const bandBottom = H * 0.87;
    const maxRowH = H * 0.185;
    const rowH = rows ? Math.min((bandBottom - bandTop) / rows, maxRowH) : 0;
    const top = bandTop + Math.max(0, (bandBottom - bandTop - rowH * rows) / 2);

    for (let i = 0; i < rows; i++) {
      const o = list[i];
      const ry = top + i * rowH;

      // خط دهبي فاصل
      g.fillStyle = 'rgba(201,162,39,0.55)';
      g.fillRect(x1, ry, x2 - x1, 2);

      // الاسم يمين
      g.textAlign = 'right';
      const title = (o.title || 'عرض بريسكي').trim();
      const tSize = this.fit(g, title, W * 0.5, Math.round(rowH * 0.26), 16);
      g.fillStyle = WHITE;
      g.font = `900 ${tSize}px Cairo, system-ui, sans-serif`;
      g.fillText(title, x2, ry + rowH * 0.4);

      // المكونات تحته
      const itemsText = (o.items ?? []).map((it) => `${it.q} ${it.name}`).join(' + ') || 'من غير منتجات';
      let iSize = Math.round(rowH * 0.14);
      g.fillStyle = '#d9b98a';
      for (; iSize > 14; iSize--) {
        g.font = `700 ${iSize}px Cairo, system-ui, sans-serif`;
        if (g.measureText(itemsText).width <= W * 0.62) break;
      }
      g.font = `700 ${iSize}px Cairo, system-ui, sans-serif`;
      const ln = this.wrap(g, itemsText, W * 0.62, 1);
      if (ln.length) g.fillText(ln[0], x2, ry + rowH * 0.4 + iSize * 1.7);

      // السعر شمال
      const pSize = Math.round(Math.min(rowH * 0.3, H * 0.05));
      g.font = `900 ${pSize}px Cairo, system-ui, sans-serif`;
      g.fillStyle = '#e8c469';
      const price = String(Math.round(Number(o.price || 0)));
      g.textAlign = 'right';
      const pw = g.measureText(price).width;
      g.fillText(price, x1 + W * 0.17, ry + rowH * 0.62);
      g.font = `800 ${Math.round(rowH * 0.16)}px Cairo, system-ui, sans-serif`;
      g.textAlign = 'right';
      g.fillText('جنيه', x1 + W * 0.17 - pw - W * 0.012, ry + rowH * 0.62);
    }

    if (rows) {
      g.fillStyle = 'rgba(201,162,39,0.55)';
      g.fillRect(x1, top + rows * rowH, x2 - x1, 2);
    }

    // سطر الفوتر
    g.textAlign = 'center';
    g.fillStyle = '#d9b98a';
    g.font = `700 ${Math.round(H * 0.022)}px Cairo, system-ui, sans-serif`;
    g.fillText('اطلب من الموقع أو التطبيق · briski-eg.vercel.app', W / 2, H * 0.945);
  }

  private draw(): void {
    const canvas = this.cv()?.nativeElement;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    // الـ QR واللوجو بيتحمّلوا كصور عشان يترسموا
    if (this.qrUrl && !this.imgs.has('__qr__')) {
      this.loadImg(this.qrUrl).then((im) => {
        this.imgs.set('__qr__', im);
        this.draw();
      });
      return;
    }
    if (!this.imgs.has('__logo__')) {
      this.loadImg('img/logo-white.png').then((im) => {
        this.imgs.set('__logo__', im);
        this.draw();
      });
      return;
    }
    const list = this.data.offers();
    if (this.mode() === 'one') {
      const o = this.current();
      if (o) this.drawOne(g, o);
      else this.base(g);
    } else {
      this.drawAll(g, list);
    }
  }

  async png(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const c = this.cv()?.nativeElement;
      if (!c) throw new Error('مفيش تصميم');
      const a = document.createElement('a');
      a.href = c.toDataURL('image/png');
      const name = this.mode() === 'one' ? (this.current()?.title || 'offer') : 'all-offers';
      a.download = `briski-${name.replace(/\s+/g, '-')}.png`;
      a.click();
      this.toast.show('تم تنزيل الصورة');
    } catch (e) {
      this.toast.show(e instanceof Error ? e.message : 'التصدير فشل');
    } finally {
      this.busy.set(false);
    }
  }
}
