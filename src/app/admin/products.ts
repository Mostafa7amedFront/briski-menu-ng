import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminData } from './admin-data';
import { Toast } from '../core/toast';
import { arWhen, egp, n, pl } from '../core/format';

@Component({
  selector: 'app-admin-products',
  imports: [RouterLink, FormsModule],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>المنتجات</h1>
          <p class="adm-sub">{{ num(data.productsTotal()) }} {{ pl(data.productsTotal(), 'منتج', 'منتجين', 'منتجات', 'منتج') }} في {{ num(data.cats().length) }} {{ pl(data.cats().length, 'قسم', 'قسمين', 'أقسام', 'قسم') }}</p>
        </div>
        <a class="adm-btn primary" routerLink="/admin/products/new">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" width="18" height="18"><path d="M12 5v14M5 12h14"/></svg>
          منتج جديد
        </a>
      </div>

      <div class="lst-tools">
        <div class="lst-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" width="17" height="17"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>
          <input [ngModel]="q()" (ngModelChange)="onSearch($event)" placeholder="دوّر على منتج بالاسم" />
        </div>
        <div class="lst-pills">
          <button type="button" class="lst-pill" [class.on]="!cat()" (click)="setCat('')">الكل <i>{{ num(data.productsCounts()[''] ?? 0) }}</i></button>
          @for (c of data.cats(); track c.id) {
            <button type="button" class="lst-pill" [class.on]="cat() === c.id" (click)="setCat(c.id)">{{ c.name }} <i>{{ num(data.productsCounts()[c.id] ?? 0) }}</i></button>
          }
        </div>
      </div>

      <div class="lst-list">
        @for (p of list(); track p.id) {
          <article class="lst-item">
            <a class="lst-row" [routerLink]="['/admin/products', p.id]">
              <span class="lst-thumb" [class.ph]="!p.image_url">
                <img [src]="p.image_url || 'img/placeholder.jpg'" [alt]="p.name" />
              </span>
              <span class="lst-main">
                <b>{{ p.name }}</b>
                <span class="lst-cat">{{ data.catLabel(p.category_id) }}</span>
                @if (p.created_at) { <span class="lst-when">{{ arWhen(p.created_at) }}</span> }
              </span>
              <span class="lst-side">
                <b class="lst-total">{{ price(p.price) }}</b>
                @if (!p.is_available) { <span class="lst-chip" data-s="canceled">متوقف</span> }
              </span>
            </a>
            <div class="lst-foot">
              <a class="lst-act-i ico" [routerLink]="['/admin/products', p.id]" aria-label="تعديل" title="تعديل"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="M13.5 6.5 17.5 10.5" /></svg></a>
              @if (confirmId() === p.id) {
                <button class="lst-act-i danger" type="button" (click)="del(p.id, p.name)">تأكيد الحذف</button>
                <button class="lst-act-i" type="button" (click)="confirmId.set('')">إلغاء</button>
              } @else {
                <button class="lst-act-i danger ico" type="button" (click)="confirmId.set(p.id)" aria-label="حذف" title="حذف"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6.5 7 7.6 20h8.8L17.5 7" /></svg></button>
              }
            </div>
          </article>
        } @empty {
          <div class="lst-empty"><b>مفيش نتايج</b>جرّب كلمة تانية أو اختار قسم مختلف.</div>
        }
      </div>

      @if (data.productsTotal() > 0) {
        <div class="pg">
          <span class="pg-info">صفحة {{ num(page()) }} من {{ num(pages()) }} · {{ num(data.productsTotal()) }} منتج</span>
          <div class="pg-btns">
            <button type="button" class="pg-btn" [disabled]="page() <= 1" (click)="go(page() - 1)">السابق</button>
            <button type="button" class="pg-btn" [disabled]="page() >= pages()" (click)="go(page() + 1)">التالي</button>
          </div>
          <label class="pg-size">
            <span>في الصفحة</span>
            <select [value]="size()" (change)="setSize(val($event))">
              @for (s of sizes; track s) { <option [value]="s">{{ s }}</option> }
            </select>
          </label>
        </div>
      }
    </div>
  `,
})
export class AdminProducts {
  readonly data = inject(AdminData);
  private readonly toast = inject(Toast);
  price = egp;
  num = n;
  pl = pl;
  arWhen = arWhen;

  readonly q = signal('');
  readonly cat = signal('');
  readonly confirmId = signal("");
  readonly page = signal(1);
  readonly size = signal(20);
  readonly sizes = [10, 15, 20, 50, 100];
  readonly pages = computed(() => Math.max(1, Math.ceil(this.data.productsTotal() / this.size())));
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    void this.data.ensure();
    void this.reload();
  }

  readonly list = computed(() => this.data.productsPage());

  async reload() {
    await this.data.loadProducts({ page: this.page(), size: this.size(), cat: this.cat(), q: this.q() });
    void this.data.loadProductCounts(this.q());
  }

  setCat(id: string) {
    if (this.cat() === id) return;
    this.cat.set(id);
    this.page.set(1);
    void this.reload();
  }

  go(p: number) {
    const next = Math.min(Math.max(1, p), this.pages());
    if (next === this.page()) return;
    this.page.set(next);
    void this.reload();
  }

  setSize(v: string) {
    const s = Number(v) || 20;
    if (s === this.size()) return;
    this.size.set(s);
    this.page.set(1);
    void this.data.loadProducts({ page: 1, size: s, cat: this.cat(), q: this.q() });
  }

  when(iso: string) {
    try {
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  onSearch(v: string) {
    this.q.set(v);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.page.set(1);
      void this.reload();
    }, 350);
  }

  val(e: Event) {
    return (e.target as HTMLInputElement | HTMLSelectElement).value;
  }

  async del(id: string, name: string) {
    this.confirmId.set('');
    const e = await this.data.deleteProduct(id);
    this.toast.show(e ?? 'تم الحذف');
    if (!e) void this.reload();
  }
}
