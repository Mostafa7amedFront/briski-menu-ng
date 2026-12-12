import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminData } from './admin-data';
import { Toast } from '../core/toast';
import { egp, n, pl } from '../core/format';

@Component({
  selector: 'app-admin-products',
  imports: [RouterLink, FormsModule],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>المنتجات</h1>
          <p class="adm-sub">{{ num(data.items().length) }} {{ pl(data.items().length, 'منتج', 'منتجين', 'منتجات', 'منتج') }} في {{ num(data.cats().length) }} {{ pl(data.cats().length, 'قسم', 'قسمين', 'أقسام', 'قسم') }}</p>
        </div>
        <a class="adm-btn primary" routerLink="/admin/products/new">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" width="18" height="18"><path d="M12 5v14M5 12h14"/></svg>
          منتج جديد
        </a>
      </div>

      <div class="lst-tools">
        <div class="lst-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" width="17" height="17"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>
          <input [ngModel]="q()" (ngModelChange)="q.set($event)" placeholder="دوّر على منتج بالاسم" />
        </div>
        <div class="lst-pills">
          <button type="button" class="lst-pill" [class.on]="!cat()" (click)="cat.set('')">الكل <i>{{ num(data.items().length) }}</i></button>
          @for (c of data.cats(); track c.id) {
            <button type="button" class="lst-pill" [class.on]="cat() === c.id" (click)="cat.set(c.id)">{{ c.name }} <i>{{ num(data.countByCat().get(c.id) ?? 0) }}</i></button>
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
    </div>
  `,
})
export class AdminProducts {
  readonly data = inject(AdminData);
  private readonly toast = inject(Toast);
  price = egp;
  num = n;
  pl = pl;

  readonly q = signal('');
  readonly cat = signal('');
  readonly confirmId = signal("");

  constructor() {
    void this.data.ensure();
  }

  readonly list = computed(() => {
    const t = this.q().trim();
    const c = this.cat();
    return this.data
      .items()
      .filter(
        (p) =>
          (!c || p.category_id === c) &&
          (!t || p.name.includes(t) || (p.description ?? '').includes(t))
      );
  });

  async del(id: string, name: string) {
    this.confirmId.set('');
    const e = await this.data.deleteProduct(id);
    this.toast.show(e ?? 'تم الحذف');
  }
}
