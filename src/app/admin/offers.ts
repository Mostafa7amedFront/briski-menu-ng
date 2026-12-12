import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AdminData, AdminOffer } from './admin-data';
import { Toast } from '../core/toast';
import { egp, n, pl } from '../core/format';

type Row = { name: string; q: number };

@Component({
  selector: 'app-admin-offers',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>العروض</h1>
          <p class="adm-sub">{{ num(data.offers().length) }} {{ pl(data.offers().length, 'عرض', 'عرضين', 'عروض', 'عرض') }} في اللوحة</p>
        </div>
        <a class="adm-btn ghost" routerLink="/admin/offer-cards">تصميمات العروض</a>
        <button class="adm-btn primary" type="button" (click)="openNew()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" width="18" height="18"><path d="M12 5v14M5 12h14"/></svg>
          عرض جديد
        </button>
      </div>

      @if (open()) {
        <div class="ds-card" style="padding:14px;margin-bottom:12px">
          <div class="ds-field">
            <label>اسم العرض</label>
            <input class="ds-in" [ngModel]="title()" (ngModelChange)="title.set($event)" placeholder="مثال: عرض العيلة" />
          </div>
          <div class="ds-field">
            <label>السعر</label>
            <input class="ds-in" type="number" inputmode="decimal" [ngModel]="price()" (ngModelChange)="price.set($event)" placeholder="290" />
          </div>
          <div class="ds-field">
            <label>صورة العرض</label>
            <div class="adm-up" [class.has]="!!image()" (click)="file.click()">
              @if (image()) {
                <img [src]="image()!" alt="صورة العرض" />
                <span class="adm-up-x">تغيير الصورة</span>
                <button class="img-x up" type="button" (click)="$event.stopPropagation(); image.set('')" aria-label="شيل الصورة" title="شيل الصورة"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6 6 18" /></svg></button>
              } @else {
                <div class="adm-up-ph">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" width="30" height="30"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3"/></svg>
                  <b>ارفع صورة</b>
                  <span>ملف من الموبايل أو سحب وإفلات</span>
                </div>
              }
            </div>
            <input #file type="file" accept="image/*" hidden (change)="pickImg($event)" />
            <div class="adm-up-btns">
              <button type="button" class="adm-btn sm ghost" (click)="file.click()">{{ uploading() ? 'بيرفع…' : 'اختار صورة' }}</button>
            </div>
            <input class="ds-in" style="margin-top:8px" [ngModel]="image()" (ngModelChange)="image.set($event)" placeholder="أو الصق لينك الصورة" />
          </div>
          <div class="ds-field">
            <label>وصف قصير</label>
            <input class="ds-in" [ngModel]="desc()" (ngModelChange)="desc.set($event)" placeholder="3 شيش + 2 كفتة" />
          </div>

          <div class="ds-field">
            <label>المنتجات اللي جوه العرض</label>
            <div style="display:flex;gap:8px;align-items:center">
              <select class="ds-in" [ngModel]="pick()" (ngModelChange)="pick.set($event)" [ngModelOptions]="{ standalone: true }">
                <option value="">اختار منتج</option>
                @for (p of data.items(); track p.id) {
                  <option [value]="p.name">{{ p.name }}</option>
                }
              </select>
              <input class="ds-in" type="number" min="1" style="max-width:78px" [ngModel]="qty()" (ngModelChange)="qty.set($event)" [ngModelOptions]="{ standalone: true }" />
              <button class="lst-act-i solid" type="button" (click)="addRow()">ضيف</button>
            </div>
          </div>

          @if (rows().length) {
            <div class="lst-list" style="margin:8px 0">
              @for (r of rows(); track r.name) {
                <div class="lst-item">
                  <div class="lst-row">
                    <span class="lst-main"><b>{{ r.name }}</b><span class="lst-cat">{{ num(r.q) }} ×</span></span>
                    <span class="lst-side"><b class="lst-total">{{ num(r.q) }}</b><span class="lst-cat">كمية</span></span>
                  </div>
                  <div class="lst-foot">
                    <button class="lst-act-i danger" type="button" (click)="removeRow(r.name)">شيل</button>
                  </div>
                </div>
              }
            </div>
          } @else {
            <div class="lst-empty" style="margin:8px 0"><b>مفيش منتجات مضافة</b>اختار منتج وحدد الكمية.</div>
          }

          @if (err()) { <div class="adm-err" style="margin:8px 0">{{ err() }}</div> }
          <div class="lst-acts" style="justify-content:flex-start;margin-top:10px">
            <button class="lst-act-i solid" type="button" [disabled]="busy()" (click)="save()">{{ editId() ? 'حفظ التعديل' : 'إنشاء العرض' }}</button>
            <button class="lst-act-i" type="button" (click)="close()">إلغاء</button>
          </div>
        </div>
      }

      <div class="lst-list">
        @for (o of data.offers(); track o.id) {
          <article class="lst-item">
            <div class="lst-row">
              <span class="lst-thumb" [class.ph]="!o.image_url">
                <img [src]="o.image_url || 'img/placeholder.jpg'" [alt]="o.title" />
              </span>
              <span class="lst-main">
                <b>{{ o.title }}</b>
                <span class="lst-cat">{{ inside(o) }}</span>
              </span>
              <span class="lst-side">
                <b class="lst-total">{{ price2(o.price) }}</b>
                @if (!o.is_active) { <span class="lst-chip" data-s="canceled">موقوف</span> }
              </span>
            </div>
            <div class="lst-foot">
              <button class="lst-act-i ico" type="button" (click)="edit(o)" aria-label="تعديل" title="تعديل"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="M13.5 6.5 17.5 10.5" /></svg></button>
              <button class="lst-act-i" type="button" (click)="toggle(o)">{{ o.is_active ? 'إيقاف' : 'تشغيل' }}</button>
              @if (confirmId() === o.id) {
                <button class="lst-act-i danger" type="button" (click)="del(o.id)">تأكيد الحذف</button>
                <button class="lst-act-i" type="button" (click)="confirmId.set('')">إلغاء</button>
              } @else {
                <button class="lst-act-i danger ico" type="button" (click)="confirmId.set(o.id)" aria-label="حذف" title="حذف"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6.5 7 7.6 20h8.8L17.5 7" /></svg></button>
              }
            </div>
          </article>
        } @empty {
          <div class="lst-empty"><b>مفيش عروض لسه</b>ابدأ بعرض جديد واختار المنتجات اللي جواه.</div>
        }
      </div>
    </div>
  `,
})
export class AdminOffers {
  readonly data = inject(AdminData);
  private readonly toast = inject(Toast);
  price2 = egp;
  num = n;
  pl = pl;

  readonly open = signal(false);
  readonly editId = signal('');
  readonly title = signal('');
  readonly price = signal<number | string>('');
  readonly image = signal('');
  readonly desc = signal('');
  readonly rows = signal<Row[]>([]);
  readonly pick = signal('');
  readonly qty = signal<number | string>(1);
  readonly err = signal('');
  readonly busy = signal(false);
  readonly uploading = signal(false);
  readonly confirmId = signal('');

  constructor() {
    void this.data.ensure();
  }

  async pickImg(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      this.err.set('الملف لازم يكون صورة');
      return;
    }
    this.err.set('');
    this.uploading.set(true);
    const r = await this.data.uploadProductImage(f);
    this.uploading.set(false);
    if (r.error || !r.url) {
      this.err.set(r.error || 'الرفع مافيش');
      return;
    }
    this.image.set(r.url);
  }

  inside(o: AdminOffer): string {
    const list = (o.items ?? []).map((i) => `${i.q} ${i.name}`).join(' + ');
    return list || 'من غير منتجات';
  }

  openNew() {
    this.editId.set('');
    this.title.set('');
    this.price.set('');
    this.image.set('');
    this.desc.set('');
    this.rows.set([]);
    this.err.set('');
    this.open.set(true);
  }

  close() {
    this.open.set(false);
    this.err.set('');
  }

  edit(o: AdminOffer) {
    this.editId.set(o.id);
    this.title.set(o.title);
    this.price.set(o.price);
    this.image.set(o.image_url ?? '');
    this.desc.set(o.description ?? '');
    this.rows.set((o.items ?? []).map((i) => ({ ...i })));
    this.err.set('');
    this.open.set(true);
  }

  addRow() {
    const name = this.pick().trim();
    const q = Math.max(1, Number(this.qty()) || 1);
    if (!name) {
      this.err.set('اختار منتج الأول.');
      return;
    }
    this.err.set('');
    const cur = this.rows();
    const found = cur.find((r) => r.name === name);
    this.rows.set(found ? cur.map((r) => (r.name === name ? { ...r, q: r.q + q } : r)) : [...cur, { name, q }]);
    this.pick.set('');
    this.qty.set(1);
  }

  removeRow(name: string) {
    this.rows.set(this.rows().filter((r) => r.name !== name));
  }

  async save() {
    const t = this.title().trim();
    const p = Number(this.price());
    if (t.length < 2) {
      this.err.set('اكتب اسم العرض.');
      return;
    }
    if (!(p > 0)) {
      this.err.set('اكتب سعر العرض.');
      return;
    }
    if (!this.rows().length) {
      this.err.set('ضيف منتج واحد على الأقل جوه العرض.');
      return;
    }
    this.busy.set(true);
    const payload = {
      title: t,
      price: p,
      description: this.desc(),
      image_url: this.image(),
      items: this.rows(),
    };
    const id = this.editId();
    const e = id ? await this.data.updateOffer(id, payload as any) : await this.data.addOffer(payload);
    this.busy.set(false);
    if (e) {
      this.err.set(e);
      return;
    }
    this.open.set(false);
    this.toast.show(id ? 'تم حفظ العرض' : 'تم إنشاء العرض');
  }

  async toggle(o: AdminOffer) {
    const e = await this.data.updateOffer(o.id, { is_active: !o.is_active });
    if (e) {
      this.toast.show(e);
      return;
    }
    this.toast.show(o.is_active ? 'تم إيقاف العرض' : 'تم تشغيل العرض');
  }

  async del(id: string) {
    const e = await this.data.deleteOffer(id);
    if (e) {
      this.toast.show(e);
      return;
    }
    this.confirmId.set('');
    this.toast.show('تم حذف العرض');
  }
}
