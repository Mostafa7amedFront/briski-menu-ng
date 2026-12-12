import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdminData } from './admin-data';
import { Toast } from '../core/toast';

@Component({
  selector: 'app-admin-product-form',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="adm-page">
      <a class="adm-back" routerLink="/admin/products">→ المنتجات</a>

      <div class="adm-head">
        <div>
          <h1>{{ isEdit() ? 'تعديل منتج' : 'منتج جديد' }}</h1>
          <p class="adm-sub">البيانات دي هي اللي بتظهر للعميل في المنيو</p>
        </div>
      </div>

      <form class="adm-form" (ngSubmit)="save()">
        <div class="adm-form-main">
          <section class="adm-card">
            <div class="adm-card-h"><h2><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8" /></svg>بيانات المنتج</h2></div>

            <label class="adm-fld">
              <span>اسم المنتج *</span>
              <input name="name" [(ngModel)]="name" placeholder="مثال: كفتة مشوية" [class.bad]="tried() && !name().trim()" />
            </label>

            <div class="adm-two">
              <label class="adm-fld">
                <span>القسم *</span>
                <select name="cat" [(ngModel)]="cat" [class.bad]="tried() && !cat()">
                  <option value="">اختار القسم</option>
                  @for (c of data.cats(); track c.id) {
                    <option [value]="c.id">{{ c.name }}</option>
                  }
                </select>
              </label>

              <label class="adm-fld">
                <span>السعر بالجنيه *</span>
                <input name="price" type="number" inputmode="decimal" min="1" step="1" [(ngModel)]="price" placeholder="60" [class.bad]="tried() && !(price() > 0)" />
              </label>

              <label class="adm-fld">
                <span>خصم على المنتج % (اختياري)</span>
                <input name="disc" type="number" inputmode="numeric" min="0" max="90" step="1" [(ngModel)]="disc" placeholder="مثال: 15" />
                <small class="adm-muted">لو حطيت نسبة، الموقع هيشطب السعر القديم ويحط شارة خصم.</small>
              </label>
            </div>

            <label class="adm-fld">
              <span>وصف قصير (اختياري)</span>
              <textarea name="desc" rows="3" [(ngModel)]="desc" placeholder="مثال: كفتة بلدي مشوية على الفحم"></textarea>
            </label>

            <label class="adm-switch">
              <input type="checkbox" name="avail" [(ngModel)]="available" />
              <span class="adm-switch-t">متاح للطلب</span>
              <span class="adm-switch-s">لو مقفول، المنتج بيختفي من المنيو</span>
            </label>

            @if (tried() && bad()) {
              <div class="adm-err">كمّل الاسم والقسم والسعر الأول.</div>
            }
          </section>
        </div>

        <aside class="adm-form-side">
          <section class="adm-card">
            <div class="adm-card-h"><h2><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v14H4zM8 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM4 17l5-5 4 4 3-3 4 4" /></svg>صورة المنتج</h2></div>

            <div
              class="adm-up"
              [class.has]="!!image()"
              (click)="file.click()"
              (dragover)="over.set(true); $event.preventDefault()"
              (dragleave)="over.set(false)"
              (drop)="drop($event)"
            >
              @if (image()) {
                <img [src]="image()!" alt="صورة المنتج" />
                <span class="adm-up-x">تغيير الصورة</span>
                <button class="img-x up" type="button" (click)="$event.stopPropagation(); image.set('')" aria-label="شيل الصورة" title="شيل الصورة"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6 6 18" /></svg></button>
              } @else {
                <div class="adm-up-ph">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" width="30" height="30"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3"/></svg>
                  <b>ارفع صورة</b>
                  <span>صورة المنتج — ملف من الموبايل أو سحب وإفلات</span>
                </div>
              }
            </div>

            <input #file type="file" accept="image/*" hidden (change)="pick($event)" />

            <div class="adm-up-btns">
              <button type="button" class="adm-btn sm ghost" (click)="file.click()">اختار صورة</button>
            </div>

            @if (upErr()) { <div class="adm-err">{{ upErr() }}</div> }
            <p class="adm-hint">JPG أو PNG، أقل من 4 ميجا. الصورة بتترفع على باكت product-images في السوبابيز.</p>
          </section>

          <button class="adm-btn primary block" type="submit" [disabled]="busy()">
            {{ busy() ? 'بيتحفظ...' : (isEdit() ? 'حفظ التعديلات' : 'إضافة المنتج') }}
          </button>
          <a class="adm-btn ghost block" routerLink="/admin/products">إلغاء</a>
        </aside>
      </form>
    </div>
  `,
})
export class AdminProductForm {
  readonly data = inject(AdminData);
  private readonly toast = inject(Toast);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly id = signal('');
  readonly isEdit = signal(false);
  readonly name = signal('');
  readonly cat = signal('');
  readonly price = signal(0);
  readonly disc = signal<number | null>(null);
  readonly desc = signal('');
  readonly image = signal<string | null>(null);
  readonly available = signal(true);
  readonly tried = signal(false);
  readonly over = signal(false);
  readonly upErr = signal('');
  readonly busy = signal(false);

  private pendingFile: File | null = null;

  constructor() {
    void this.data.ensure();
    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      const p = this.data.product(id);
      if (!p) {
        this.router.navigateByUrl('/admin/products');
        return;
      }
      this.id.set(p.id);
      this.isEdit.set(true);
      this.name.set(p.name);
      this.cat.set(p.category_id ?? '');
      this.price.set(Number(p.price));
      this.disc.set(p.discount_percent != null ? Number(p.discount_percent) : null);
      this.desc.set(p.description ?? '');
      this.image.set(p.image_url ?? null);
      this.available.set(p.is_available);
    }
  }

  bad() {
    return !this.name().trim() || !this.cat() || !(this.price() > 0);
  }

  pick(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) this.read(f);
    (e.target as HTMLInputElement).value = '';
  }

  drop(e: DragEvent) {
    e.preventDefault();
    this.over.set(false);
    const f = e.dataTransfer?.files?.[0];
    if (f) this.read(f);
  }

  private read(f: File) {
    this.upErr.set('');
    if (!f.type.startsWith('image/')) {
      this.upErr.set('الملف لازم يكون صورة (JPG أو PNG).');
      return;
    }
    if (f.size > 4 * 1024 * 1024) {
      this.upErr.set('الصورة كبيرة، اختار صورة أقل من 4 ميجا.');
      return;
    }
    this.pendingFile = f;
    const r = new FileReader();
    r.onload = () => this.image.set(String(r.result));
    r.readAsDataURL(f);
  }

  async save() {
    this.tried.set(true);
    if (this.bad()) return;

    this.busy.set(true);
    this.upErr.set('');

    let imageUrl = this.image();
    if (this.pendingFile) {
      const up = await this.data.uploadProductImage(this.pendingFile);
      if (up.error) {
        this.busy.set(false);
        this.upErr.set('الصورة ما اترفعتش: ' + up.error);
        return;
      }
      imageUrl = up.url ?? null;
      this.pendingFile = null;
    }

    const body = {
      name: this.name().trim(),
      category_id: this.cat(),
      price: Number(this.price()),
      discount_percent: this.disc() && Number(this.disc()) > 0 ? Number(this.disc()) : null,
      old_price: null,
      description: this.desc().trim() || null,
      image_url: imageUrl,
      is_available: this.available(),
    };

    const e = this.isEdit()
      ? await this.data.updateProduct(this.id(), body)
      : await this.data.addProduct(body);

    this.busy.set(false);
    if (e) {
      this.upErr.set(e);
      return;
    }
    this.toast.show(this.isEdit() ? 'تم حفظ التعديلات' : 'تمت إضافة المنتج');
    this.router.navigateByUrl('/admin/products');
  }
}
