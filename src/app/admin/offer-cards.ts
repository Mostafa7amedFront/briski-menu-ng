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
    urls.add('img/plate1.jpg');
    urls.add('img/placeholder.jpg');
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

  private imgFor(o: AdminOffer): HTMLImageElement | null {
    return (o.image_url ? this.imgs.get(o.image_url) : null) ?? this.imgs.get('img/plate1.jpg') ?? null;
  }

  private oldTotal(o: AdminOffer): number {
    const items = this.data.items();
    return (o.items ?? []).reduce((s, it) => {
      const p = items.find((x) => x.name === it.name);
      return s + (p?.price || 0) * it.q;
    }, 0);
  }

  private saving(o: AdminOffer): number {
    return Math.max(0, this.oldTotal(o) - Number(o.price || 0));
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

  // ===== التصميم ١: عرض واحد =====

  private drawOne(g: CanvasRenderingContext2D, o: AdminOffer): void {
    this.base(g);
    const cx = M;
    const cy = M;
    const cw = W - M * 2;
    const ch = H - M * 2;
    const imgH = 700;

    g.fillStyle = WHITE;
    this.rr(g, cx, cy, cw, ch, 34);
    g.fill();
    g.strokeStyle = LINE;
    g.lineWidth = 3;
    this.rr(g, cx, cy, cw, ch, 34);
    g.stroke();

    // الصورة
    this.clip(g, cx, cy, cw, imgH, 34);
    const im = this.imgFor(o);
    if (im) g.drawImage(im, cx, cy, cw, imgH);
    else {
      g.fillStyle = '#eadfcd';
      g.fillRect(cx, cy, cw, imgH);
    }
    g.restore();

    // شرايط الصورة: «عرض» يمين، و«وفّر» شمال
    this.pill(g, 'عرض', cx + cw - 26, cy + 26, WINE, WHITE, 30, 58);
    const save = this.saving(o);
    if (save > 0) {
      const t = `وفّر ${ar(Math.round(save))} ج.م`;
      g.font = `900 30px Cairo, system-ui, sans-serif`;
      const tw = g.measureText(t).width;
      const pw = tw + 60;
      g.fillStyle = GOLD;
      this.rr(g, cx + 26, cy + 26, pw, 58, 29);
      g.fill();
      g.fillStyle = '#3a1402';
      g.textAlign = 'left';
      g.fillText(t, cx + 26 + 30, cy + 26 + 29 + 11);
    }

    // الاسم
    const pad = 44;
    const bodyW = cw - pad * 2;
    let y = cy + imgH + 96;
    g.direction = 'rtl';
    g.textAlign = 'right';
    const title = (o.title || 'عرض بريسكي').trim();
    const tSize = this.fit(g, title, bodyW, 66, 40);
    g.fillStyle = WINE;
    g.font = `900 ${tSize}px Cairo, system-ui, sans-serif`;
    g.fillText(title, cx + cw - pad, y);

    // المنتجات
    const itemsText = (o.items ?? []).map((i) => `${ar(i.q)} ${i.name}`).join(' + ') || 'من غير منتجات';
    g.font = `700 34px Cairo, system-ui, sans-serif`;
    g.fillStyle = MUTED;
    const lines = this.wrap(g, itemsText, bodyW, 2);
    y += 62;
    for (const ln of lines) {
      y += 46;
      g.fillText(ln, cx + cw - pad, y);
    }

    // السعر — بيتحرك مع المحتوى، مش مربوط بقاع الكارت
    const priceY = Math.min(y + 168, cy + ch - 168 - 60);
    g.direction = 'rtl';
    g.textAlign = 'right';
    g.fillStyle = WINE;
    g.font = `900 88px Cairo, system-ui, sans-serif`;
    const priceText = ar(Math.round(Number(o.price || 0)));
    g.fillText(priceText, cx + cw - pad, priceY);
    const pw2 = g.measureText(priceText).width;
    g.font = `800 40px Cairo, system-ui, sans-serif`;
    g.fillText('ج.م', cx + cw - pad - pw2 - 14, priceY);
    const cw2 = g.measureText('ج.م').width;
    const old = this.oldTotal(o);
    if (old > Number(o.price || 0)) {
      const oldText = ar(Math.round(old));
      g.font = `700 38px Cairo, system-ui, sans-serif`;
      g.fillStyle = OLD;
      const ox = cx + cw - pad - pw2 - cw2 - 40;
      g.fillText(oldText, ox, priceY - 6);
      const ow = g.measureText(oldText).width;
      g.strokeStyle = OLD;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(ox, priceY - 20);
      g.lineTo(ox - ow, priceY - 20);
      g.stroke();
    }

    // الفوتر
    this.footer(g, cx, cy + ch - 168, cw, 168, 34);
  }

  // ===== التصميم ٢: كل العروض =====

  private mini(g: CanvasRenderingContext2D, o: AdminOffer, x: number, y: number, w: number, h: number): void {
    g.fillStyle = WHITE;
    this.rr(g, x, y, w, h, 26);
    g.fill();
    g.strokeStyle = LINE;
    g.lineWidth = 3;
    this.rr(g, x, y, w, h, 26);
    g.stroke();

    const imgH = Math.round(h * 0.56);
    this.clip(g, x, y, w, imgH, 26);
    const im = this.imgFor(o);
    if (im) g.drawImage(im, x, y, w, imgH);
    else {
      g.fillStyle = '#eadfcd';
      g.fillRect(x, y, w, imgH);
    }
    g.restore();

    this.pill(g, 'عرض', x + w - 16, y + 16, WINE, WHITE, 22, 44);

    const pad = 26;
    const bw = w - pad * 2;
    let ty = y + imgH + 62;
    g.direction = 'rtl';
    g.textAlign = 'right';
    const title = (o.title || 'عرض').trim();
    const ts = this.fit(g, title, bw, 40, 26);
    g.fillStyle = WINE;
    g.font = `900 ${ts}px Cairo, system-ui, sans-serif`;
    g.fillText(title, x + w - pad, ty);

    g.font = `700 25px Cairo, system-ui, sans-serif`;
    g.fillStyle = MUTED;
    const itemsText = (o.items ?? []).map((i) => `${ar(i.q)} ${i.name}`).join(' + ') || '';
    const ln = this.wrap(g, itemsText, bw, 1);
    if (ln.length) g.fillText(ln[0], x + w - pad, ty + 40);

    g.font = `900 44px Cairo, system-ui, sans-serif`;
    g.fillStyle = WINE;
    const pt = ar(Math.round(Number(o.price || 0)));
    g.fillText(pt, x + w - pad, y + h - 30);
    const pwid = g.measureText(pt).width;
    g.font = `800 26px Cairo, system-ui, sans-serif`;
    g.fillText('ج.م', x + w - pad - pwid - 10, y + h - 30);
  }

  private drawAll(g: CanvasRenderingContext2D, list: AdminOffer[]): void {
    this.base(g);
    const top = 118;
    g.direction = 'rtl';
    g.textAlign = 'right';
    g.fillStyle = WINE;
    g.font = '900 68px Cairo, system-ui, sans-serif';
    g.fillText('عروض بريسكي', W - M, top + 40);
    g.fillStyle = MUTED;
    g.font = '700 32px Cairo, system-ui, sans-serif';
    g.fillText('كل العروض اللي على الموقع في مكان واحد', W - M, top + 104);

    const areaTop = top + 168;
    const areaBottom = H - M - 200;
    const gap = 26;
    const colW = (W - M * 2 - gap) / 2;

    if (!list.length) {
      g.fillStyle = MUTED;
      g.font = '700 34px Cairo, system-ui, sans-serif';
      g.fillText('مفيش عروض مضافة', W - M, areaTop + 60);
    } else if (list.length === 1) {
      const cw = 640;
      const ch = areaBottom - areaTop;
      this.mini(g, list[0], W - M - cw, areaTop, cw, Math.min(ch, 720));
    } else {
      const rows = Math.min(2, Math.ceil(list.length / 2));
      const cardH = (areaBottom - areaTop - gap * (rows - 1)) / rows;
      const shown = Math.min(list.length, 4);
      for (let i = 0; i < shown; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const inRow = Math.min(2, shown - row * 2);
        // كارت لوحده في آخر صف بيتوسّط
        const x = inRow === 1 ? (W - colW) / 2 : W - M - colW - col * (colW + gap);
        const y = areaTop + row * (cardH + gap);
        this.mini(g, list[i], x, y, colW, cardH);
      }
      if (list.length > 4) {
        g.fillStyle = MUTED;
        g.font = '700 28px Cairo, system-ui, sans-serif';
        g.fillText(`+ ${ar(list.length - 4)} عرض كمان على الموقع`, W - M, areaBottom + 42);
      }
    }

    this.footer(g, M, H - M - 168, W - M * 2, 168, 30);
  }

  private draw(): void {
    const canvas = this.cv()?.nativeElement;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    // الـ QR بيتحمّل كصورة عشان يترسم في الفوتر
    if (this.qrUrl && !this.imgs.has('__qr__')) {
      this.loadImg(this.qrUrl).then((im) => {
        this.imgs.set('__qr__', im);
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
