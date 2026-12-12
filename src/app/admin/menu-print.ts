import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '../core/store';
import { Toast } from '../core/toast';
import { egp, n } from '../core/format';

type Line = { name: string; price: number; desc?: string };
type Block = { label: string; items: Line[]; h: number };

/** زوايا البادج المسنن بتاع القسم */
function spikes(teeth = 26, outer = 50, inner = 41): string {
  const pts: string[] = [];
  for (let i = 0; i < teeth * 2; i++) {
    const a = (Math.PI * i) / teeth - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

/** منيو للطباعة: ورقة A4، تتصدّر PDF وصورة PNG. */
@Component({
  selector: 'app-admin-menu-print',
  imports: [RouterLink],
  template: `
    <div class="adm-page mp-screen">
      <div class="adm-head">
        <div>
          <h1>طباعة المنيو</h1>
          <p class="adm-sub">نفس التصميم بيتصدّر PDF وصورة PNG، وفيه كودين QR، واحد للموقع وواحد للتطبيق.</p>
        </div>
        <a class="adm-btn" routerLink="/admin/settings">رجوع للإعدادات</a>
      </div>

      <div class="ds-card" style="padding:12px;margin-bottom:14px">
        <div class="mp-bar">
          <div class="mp-tabs">
            <button type="button" class="mp-tab" [class.on]="lastExport() === 'pdf'" [disabled]="busy()" (click)="pdf()">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5" /></svg>
              {{ busy() === 'pdf' ? 'بيجهّز…' : 'PDF' }}
            </button>
            <button type="button" class="mp-tab" [class.on]="lastExport() === 'png'" [disabled]="busy()" (click)="png()">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="8.5" cy="9.5" r="1.6" /><path d="m5 18 4.5-5 3.5 3.5 2.5-2.5L21 18" /></svg>
              {{ busy() === 'png' ? 'بيجهّز…' : 'PNG' }}
            </button>
          </div>
          <span class="mp-bar-sep" aria-hidden="true"></span>
          <div class="mp-tabs">
            <button type="button" class="mp-tab" [class.on]="theme() === 'cream'" (click)="theme.set('cream')">كريمي</button>
            <button type="button" class="mp-tab" [class.on]="theme() === 'burg'" (click)="theme.set('burg')">نبيتي</button>
          </div>
          <span class="mp-bar-n">{{ num(pages().length + 1) }} صفحة</span>
        </div>
      </div>

      <div class="mp-wrap">
        @for (page of pages(); track $index) {
          <div class="mp-slot" [style.height.px]="1123 * scale()">
          <div class="mp-page" [class.mp-burg]="theme() === 'burg'" [style.transform]="'scale(' + scale() + ')'">
            <div class="mp-card">
              <header class="mp-head">
                <img src="img/logo-print.png" alt="بريسكي" />
                <div class="mp-head-t">
                  <b>المنيو</b>
                  <span>{{ hours() }}</span>
                </div>
              </header>

              <div class="mp-cols">
                @for (col of page; track $index) {
                  <div class="mp-col">
                    @for (b of col; track b.label) {
                      <section class="mp-block">
                        <div class="mp-badge">
                          <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon
              [attr.points]="spikePts"
              [attr.fill]="theme() === 'burg' ? '#F2A71B' : '#630716'"
              [attr.stroke]="theme() === 'burg' ? '#4A0510' : '#F2A71B'"
              stroke-width="1.4"
            /></svg>
                          <b>{{ b.label }}</b>
                        </div>
                        @for (it of b.items; track it.name) {
                          <div class="mp-it">
                            <b class="mp-nm">{{ it.name }}</b>
                            <i class="mp-dots"></i>
                            <span class="mp-pr">{{ price(it.price) }}</span>
                          </div>
                          @if (it.desc) { <small class="mp-desc">{{ it.desc }}</small> }
                        }
                      </section>
                    }
                  </div>
                }
              </div>

              <footer class="mp-foot">
                <div class="mp-qrc">
                  <img src="img/qr-menu.png" alt="كود الموقع" />
                  <span>الموقع</span>
                </div>
                <div class="mp-foot-t">
                  <b>بريسكي على الموقع والتطبيق</b>
                  <span dir="ltr">briski-eg.vercel.app</span>
                  @if (phone()) { <span dir="ltr">{{ phone() }}</span> }
                </div>
                <div class="mp-qrc">
                  <img src="img/qr-app.png" alt="كود التطبيق" />
                  <span>أندرويد وآيفون</span>
                </div>
              </footer>
            </div>
          </div>
          </div>
        }
        @if (offers().length) {
        <div class="mp-slot" [style.height.px]="1123 * scale()">
          <div class="mp-page mp-offers" [class.mp-burg]="theme() === 'burg'" [style.transform]="'scale(' + scale() + ')'">
            <div class="mp-card">
              <header class="mp-head">
                <img src="img/logo-print.png" alt="بريسكي" />
                <div class="mp-head-t">
                  <b>العروض</b>
                  <span>{{ hours() }}</span>
                </div>
              </header>

              <div class="mp-offers-list">
                @for (o of offers(); track o.name) {
                  <section class="mp-offer">
                    <div class="mp-badge mp-offer-badge">
                      <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon
                        [attr.points]="spikePts"
                        [attr.fill]="theme() === 'burg' ? '#F2A71B' : '#630716'"
                        [attr.stroke]="theme() === 'burg' ? '#4A0510' : '#F2A71B'"
                        stroke-width="1.4"
                      /></svg>
                      <b>{{ o.name }}</b>
                    </div>
                    <div class="mp-offer-body">
                      <div class="mp-offer-top">
                        <b class="mp-offer-price">{{ price(o.price) }}</b>
                      </div>
                      <p class="mp-offer-cont">{{ o.contents }}</p>
                    </div>
                  </section>
                }
              </div>

              <footer class="mp-foot">
                <div class="mp-qrc">
                  <img src="img/qr-menu.png" alt="كود الموقع" />
                  <span>الموقع</span>
                </div>
                <div class="mp-foot-t">
                  <b>بريسكي على الموقع والتطبيق</b>
                  <span dir="ltr">briski-eg.vercel.app</span>
                  @if (phone()) { <span dir="ltr">{{ phone() }}</span> }
                </div>
                <div class="mp-qrc">
                  <img src="img/qr-app.png" alt="كود التطبيق" />
                  <span>أندرويد وآيفون</span>
                </div>
              </footer>
            </div>
          </div>
        </div>
        }
      </div>
    </div>
  `,
})
export class AdminMenuPrint {
  private readonly store = inject(Store);
  private readonly toast = inject(Toast);

  price = egp;
  num = n;
  readonly lastExport = signal<'pdf' | 'png' | null>(null);
  /** صفحة العروض في آخر المنيو — من جدول العروض نفسه، مش قايمة مكتوبة في الكود. */
  readonly offers = computed(() =>
    this.store.activeOffers().map((o) => ({
      name: o.title,
      price: o.price,
      contents:
        (o.items ?? [])
          .map((it) => (it.q > 1 ? `${n(it.q)} ${it.name}` : it.name))
          .join(' + ') ||
        o.desc ||
        '',
    })),
  );
  readonly spikePts = spikes();
  readonly busy = signal<'' | 'pdf' | 'png'>('');
  readonly scale = signal(1);
  readonly theme = signal<'cream' | 'burg'>('cream');

  readonly hours = computed(() => this.store.settings().hours || '');
  readonly phone = computed(() => this.store.branches().find((b) => b.isPrimary)?.phone || this.store.phones()[0]?.phone || '');

  /** بنقسّم الأقسام على عمودين، ولو مالقاش مكان بيفتح صفحة جديدة */
  readonly pages = computed<Block[][][]>(() => {
    const blocks: Block[] = this.store
      .cats()
      .filter((c) => c.items.length > 0)
      .map((c) => {
        const items: Line[] = c.items.map((i) => ({ name: i.name, price: i.price, desc: i.desc }));
        const h = 104 + items.reduce((t, i) => t + (i.desc ? 48 : 31), 0);
        return { label: c.label, items, h };
      });

    const COL_H = 800;
    const pages: Block[][][] = [];
    let cols: Block[][] = [[], []];
    let used = [0, 0];

    for (const b of blocks) {
      if (used[0] + b.h <= COL_H) {
        cols[0].push(b);
        used[0] += b.h;
      } else if (used[1] + b.h <= COL_H) {
        cols[1].push(b);
        used[1] += b.h;
      } else {
        pages.push(cols);
        cols = [[b], []];
        used = [b.h, 0];
      }
    }
    if (cols[0].length || cols[1].length) pages.push(cols);
    return pages.length ? pages : [[[], []]];
  });

  constructor() {
    void this.store.loadMenu();
    void this.store.loadSettings();
    const upd = () => this.scale.set(Math.min(1, Math.max(0.2, (window.innerWidth - 44) / 794)));
    upd();
    window.addEventListener('resize', upd);
  }

  /** بنصدّر بمقاس الورقة الأصلي مش بالمصغّر اللي على الشاشة */
  private async unscaled<T>(fn: () => Promise<T>): Promise<T> {
    const prev = this.scale();
    this.scale.set(1);
    await new Promise((r) => setTimeout(r, 60));
    try {
      return await fn();
    } finally {
      this.scale.set(prev);
    }
  }

  /** بنصدّر بالـ SVG foreignObject عشان العربي يترسم بمحرّك المتصفح نفسه؛
   *  html2canvas كان بيكرّر الحروف العربية في الملف المصدّر. */
  private async shot(el: HTMLElement, ratio = 2): Promise<Blob> {
    const { toBlob } = await this.loadLib(() => import('html-to-image'));
    await document.fonts.ready;
    const blob = await toBlob(el, {
      pixelRatio: ratio,
      width: 794,
      height: 1123,
      backgroundColor: '#ffffff',
      cacheBust: true,
      style: { transform: 'none', margin: '0' },
    });
    if (!blob) throw new Error('الصورة مطلعتش');
    return blob;
  }

  /** jsPDF بيحط الصورة زي ما هي، فبنحوّلها JPEG الأول عشان الملف يفضل صغير.
   *  بنستخدم toBlob بدل toDataURL عشان الموبايل ما يقعش من كتر الذاكرة. */
  private async jpegFrom(blob: Blob): Promise<string> {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = () => rej(new Error('الصورة مطلعتش من المتصفح'));
        img.src = url;
      });
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('المتصفح مش قادر يجهّز الصورة');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0);
      const out = await new Promise<Blob | null>((res) => c.toBlob((b) => res(b), 'image/jpeg', 0.9));
      if (!out) throw new Error('المتصفح مش قادر يحوّل الصورة');
      return await this.blobUrl(out);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** لو الملف اللي الصفحة محتاجاه اتغيّر بعد آخر نشر، بنحدّث الصفحة مرة واحدة
   *  بدل ما التصدير يفشل من غير سبب واضح. */
  private async loadLib<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch {
      const KEY = 'briski-lib-reload';
      if (!sessionStorage.getItem(KEY)) {
        sessionStorage.setItem(KEY, '1');
        location.reload();
        throw new Error('بنحدّث الصفحة، جرّب التحميل تاني بعد ثانية');
      }
      throw new Error('الصفحة محتاجة تحديث، اقفل التطبيق وافتحه تاني');
    }
  }

  private blobUrl(blob: Blob): Promise<string> {
    return new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result));
      fr.readAsDataURL(blob);
    });
  }

  private save(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 60000);
  }

  async pdf() {
    if (this.busy()) return;
    this.busy.set('pdf');
    this.lastExport.set('pdf');
    try {
      return await this.unscaled(async () => {
      const { jsPDF } = await this.loadLib(() => import('jspdf'));
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const els = [...document.querySelectorAll<HTMLElement>('.mp-page')];
      for (let i = 0; i < els.length; i++) {
        let img: string;
        try {
          img = await this.jpegFrom(await this.shot(els[i], 2));
        } catch {
          img = await this.jpegFrom(await this.shot(els[i], 1.3));
        }
        if (i) doc.addPage();
        doc.addImage(img, 'JPEG', 0, 0, 210, 297);
      }
      const blob = doc.output('blob');
      if (!blob || blob.size < 2000) throw new Error('الملف طلع فاضي');
      this.save(blob, 'briski-menu.pdf');
      this.toast.show('المنيو نزل');
      });
    } catch (e: any) {
      this.toast.show('المنيو ماطلعش: ' + (e?.message ?? 'خطأ'));
    } finally {
      this.busy.set('');
    }
  }

  async png() {
    this.lastExport.set('png');
    if (this.busy()) return;
    this.busy.set('png');
    try {
      return await this.unscaled(async () => {
      const els = [...document.querySelectorAll<HTMLElement>('.mp-page')];
      for (let i = 0; i < els.length; i++) {
        const blob = await this.shot(els[i]);
        this.save(blob, els.length > 1 ? `briski-menu-${i + 1}.png` : 'briski-menu.png');
      }
      this.toast.show('الصورة نزلت');
      });
    } catch (e: any) {
      this.toast.show('الصورة مطلعتش: ' + (e?.message ?? 'خطأ'));
    } finally {
      this.busy.set('');
    }
  }
}
