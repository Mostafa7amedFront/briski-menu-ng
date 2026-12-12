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
    urls.add('img/logo-wine.png');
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
   * كارت العرض — بنفس شكل كارت الكوبون في الموقع:
   * خط دهبي رفيع على الحد العلوي، اللوجو يمين وسطر صغير شمال، اسم العرض هو البطل
   * نبيتي كبير على اليمين، وتحته سطر المكونات، وبعدين فاصل منقّط، وتحته السعر
   * والـQR وجملة «امسح الكود واشتري من الموقع»، واللينك في الآخر.
   * مفيش نجمة، مفيش صورة، مفيش فوتر نبيتي. نفس الكارت في النسختين.
   */
  private card(g: CanvasRenderingContext2D, o: AdminOffer, x: number, y: number, w: number, h: number): void {
    const pad = w * 0.075;

    // الخلفية والحد الدهبي العلوي
    g.fillStyle = '#fffdf8';
    g.fillRect(x, y, w, h);
    g.fillStyle = GOLD;
    g.fillRect(x + pad, y, w - pad * 2, Math.max(3, h * 0.005));

    // اللوجو يمين فوق
    const logo = this.imgs.get('__logo__');
    if (logo) {
      const lh = Math.min(h * 0.075, 88);
      const lw = (logo.width / logo.height) * lh;
      g.drawImage(logo, x + w - pad - lw, y + h * 0.045, lw, lh);
    }

    // سطر صغير شمال
    g.direction = 'rtl';
    g.textAlign = 'left';
    g.fillStyle = '#a4917c';
    g.font = `700 ${Math.round(h * 0.028)}px Cairo, system-ui, sans-serif`;
    g.fillText(`عروض بريسكي · ${this.monthYear()}`, x + pad, y + h * 0.085);

    // اسم العرض — البطل
    const title = (o.title || 'عرض بريسكي').trim();
    const tSize = this.fit(g, title, w - pad * 2, Math.round(h * 0.1), 16);
    g.textAlign = 'right';
    g.fillStyle = WINE;
    g.font = `900 ${tSize}px Cairo, system-ui, sans-serif`;
    g.fillText(title, x + w - pad, y + h * 0.205);

    // سطر المكونات
    const itemsText = (o.items ?? []).map((i) => `${ar(i.q)} ${i.name}`).join(' + ') || 'من غير منتجات';
    const iSize = Math.round(h * 0.037);
    g.font = `700 ${iSize}px Cairo, system-ui, sans-serif`;
    g.fillStyle = MUTED;
    const lines = this.wrap(g, itemsText, w - pad * 2, 2);
    let ly = y + h * 0.285;
    for (const ln of lines) {
      g.fillText(ln, x + w - pad, ly);
      ly += iSize * 1.6;
    }

    // الفاصل المنقّط
    g.save();
    g.strokeStyle = GOLD;
    g.lineWidth = Math.max(2, h * 0.0028);
    g.setLineDash([Math.max(8, w * 0.014), Math.max(6, w * 0.01)]);
    g.beginPath();
    g.moveTo(x + pad, y + h * 0.4);
    g.lineTo(x + w - pad, y + h * 0.4);
    g.stroke();
    g.restore();

    // السعر
    g.textAlign = 'right';
    g.fillStyle = '#a4917c';
    g.font = `700 ${Math.round(h * 0.028)}px Cairo, system-ui, sans-serif`;
    g.fillText('سعر العرض', x + w - pad, y + h * 0.475);
    const price = ar(Math.round(Number(o.price || 0)));
    const pSize = Math.round(h * 0.085);
    g.fillStyle = WINE;
    g.font = `900 ${pSize}px Cairo, system-ui, sans-serif`;
    g.fillText(`${price} ج.م`, x + w - pad, y + h * 0.585);

    // الـQR على الشمال وجنبه الجملة
    const qs = Math.min(h * 0.16, w * 0.18);
    const qy = y + h * 0.67;
    const qr = this.imgs.get('__qr__');
    g.fillStyle = WHITE;
    this.rr(g, x + pad, qy, qs, qs, 8);
    g.fill();
    if (qr) g.drawImage(qr, x + pad + qs * 0.06, qy + qs * 0.06, qs * 0.88, qs * 0.88);
    g.textAlign = 'right';
    g.fillStyle = MUTED;
    g.font = `700 ${Math.round(h * 0.033)}px Cairo, system-ui, sans-serif`;
    g.fillText('امسح الكود واشتري من الموقع', x + w - pad, qy + qs * 0.4);
    g.fillStyle = '#a4917c';
    g.font = `700 ${Math.round(h * 0.026)}px Cairo, system-ui, sans-serif`;
    g.fillText('briski-eg.vercel.app', x + w - pad, qy + qs * 0.8);

    // اللينك في الآخر في النص
    g.textAlign = 'center';
    g.fillStyle = '#a4917c';
    g.font = `700 ${Math.round(h * 0.024)}px Cairo, system-ui, sans-serif`;
    g.fillText('اكتب اسم العرض في صفحة الأوردر', x + w / 2, y + h * 0.93);
  }

  private monthYear(): string {
    const m = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
    const d = new Date();
    return `${m[d.getMonth()]} ${ar(d.getFullYear())}`;
  }

  private sheet(g: CanvasRenderingContext2D): void {
    this.base(g);
  }

  // ===== التصميم ١: عرض واحد =====
  private drawOne(g: CanvasRenderingContext2D, o: AdminOffer): void {
    this.sheet(g);
    const P = 34;
    this.card(g, o, P, P, W - P * 2, H - P * 2);
  }

  // ===== التصميم ٢: كل العروض =====
  private drawAll(g: CanvasRenderingContext2D, list: AdminOffer[]): void {
    this.sheet(g);
    const P = 30;
    const gap = 26;
    const shown = Math.min(list.length, 3);
    if (!shown) {
      g.direction = 'rtl';
      g.textAlign = 'center';
      g.fillStyle = MUTED;
      g.font = '700 36px Cairo, system-ui, sans-serif';
      g.fillText('مفيش عروض مضافة', W / 2, H / 2);
      return;
    }
    const cw = W - P * 2;
    const ch = (H - P * 2 - gap * (shown - 1)) / shown;
    for (let i = 0; i < shown; i++) {
      this.card(g, list[i], P, P + i * (ch + gap), cw, ch);
    }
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
      this.loadImg('img/logo-wine.png').then((im) => {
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
