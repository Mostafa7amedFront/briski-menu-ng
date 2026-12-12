import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminData } from './admin-data';
import { Toast } from '../core/toast';
import { n, pl } from '../core/format';

@Component({
  selector: 'app-admin-categories',
  imports: [FormsModule],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>الأقسام</h1>
          <p class="adm-sub">{{ num(data.cats().length) }} {{ pl(data.cats().length, 'قسم', 'قسمين', 'أقسام', 'قسم') }} في المنيو</p>
        </div>
        <button class="adm-btn primary" type="button" (click)="openAdd.set(!openAdd())">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" width="18" height="18"><path d="M12 5v14M5 12h14"/></svg>
          قسم جديد
        </button>
      </div>

      <div class="lst-tools">
        <div class="lst-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" width="17" height="17"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>
          <input [ngModel]="q()" (ngModelChange)="q.set($event)" placeholder="دوّر على قسم بالاسم" />
        </div>
        <div class="lst-pills">
          <button type="button" class="lst-pill" [class.on]="!only()" (click)="only.set('')">الكل <i>{{ num(data.cats().length) }}</i></button>
          <button type="button" class="lst-pill" [class.on]="only() === 'full'" (click)="only.set('full')">فيها منتجات <i>{{ num(fullCount()) }}</i></button>
          <button type="button" class="lst-pill" [class.on]="only() === 'empty'" (click)="only.set('empty')">فاضية <i>{{ num(emptyCount()) }}</i></button>
        </div>
      </div>

      @if (openAdd()) {
        <form class="adm-add-cat" (ngSubmit)="add()">
          <input
            name="newcat"
            [(ngModel)]="newLabel"
            placeholder="اسم القسم الجديد، مثال: المشاوي"
            class="adm-input"
          />
          <button class="adm-btn primary" type="submit" [disabled]="busy()">إضافة قسم</button>
        </form>
      }
      @if (err()) { <div class="adm-err mb">{{ err() }}</div> }

      <div class="lst-list">
        @for (c of list(); track c.id) {
          <article class="lst-item">
            @if (edit() === c.id) {
              <div class="lst-det">
                <input class="adm-input" [ngModel]="draft()" (ngModelChange)="draft.set($event)" [ngModelOptions]="{ standalone: true }" />
                <div class="lst-acts" style="justify-content:flex-start;margin-top:8px">
                  <button class="lst-act-i solid" type="button" (click)="save(c.id)">حفظ</button>
                  <button class="lst-act-i" type="button" (click)="edit.set('')">إلغاء</button>
                </div>
              </div>
            } @else {
              <div class="lst-row">
                <span class="lst-thumb" [class.ph]="!c.cover_url">
                  <img [src]="c.cover_url || 'img/placeholder.jpg'" [alt]="c.name" />
                </span>
                <span class="lst-main">
                  <b>{{ c.name }}</b>
                  <span class="lst-cat">{{ num(data.countByCat().get(c.id) ?? 0) }} منتج</span>
                </span>
                <span class="lst-side">
                  <b class="lst-total">{{ num(data.countByCat().get(c.id) ?? 0) }}</b>
                  <span class="lst-cat">منتج</span>
                </span>
              </div>
              <div class="lst-foot">
                <button class="lst-act-i ico" type="button" (click)="start(c.id, c.name)" aria-label="تعديل" title="تعديل"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="M13.5 6.5 17.5 10.5" /></svg></button>
                <button class="lst-act-i danger ico" type="button" (click)="del(c.id)" aria-label="حذف" title="حذف"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6.5 7 7.6 20h8.8L17.5 7" /></svg></button>
              </div>
            }
          </article>
        } @empty {
          <div class="lst-empty"><b>مفيش نتايج</b>جرّب كلمة تانية أو افتح قسم جديد من فوق.</div>
        }
      </div>
    </div>
  `,
})
export class AdminCategories {
  readonly data = inject(AdminData);
  private readonly toast = inject(Toast);
  num = n;
  pl = pl;

  readonly newLabel = signal('');
  readonly edit = signal('');
  readonly draft = signal('');
  readonly err = signal('');
  readonly busy = signal(false);
  readonly openAdd = signal(false);
  readonly q = signal('');
  readonly only = signal('');

  readonly fullCount = computed(() => this.data.cats().filter((c) => (this.data.countByCat().get(c.id) ?? 0) > 0).length);
  readonly emptyCount = computed(() => this.data.cats().filter((c) => !(this.data.countByCat().get(c.id) ?? 0)).length);

  readonly list = computed(() => {
    const q = this.q().trim().toLowerCase();
    const only = this.only();
    return this.data.cats().filter((c) => {
      if (q && !c.name.toLowerCase().includes(q)) return false;
      const count = this.data.countByCat().get(c.id) ?? 0;
      if (only === 'full' && !count) return false;
      if (only === 'empty' && count) return false;
      return true;
    });
  });

  constructor() {
    void this.data.ensure();
  }

  async add() {
    const v = this.newLabel().trim();
    if (v.length < 2) {
      this.err.set('اكتب اسم القسم الأول (حرفين على الأقل).');
      return;
    }
    this.err.set('');
    this.busy.set(true);
    const e = await this.data.addCat(v);
    this.busy.set(false);
    if (e) {
      this.err.set(e);
      return;
    }
    this.newLabel.set('');
    this.openAdd.set(false);
    this.toast.show('تمت إضافة القسم');
  }

  start(id: string, label: string) {
    this.edit.set(id);
    this.draft.set(label);
  }

  async save(id: string) {
    const v = this.draft().trim();
    if (v.length < 2) return;
    const e = await this.data.updateCat(id, { name: v });
    if (e) {
      this.err.set(e);
      return;
    }
    this.edit.set('');
    this.toast.show('تم الحفظ');
  }

  async del(id: string) {
    const e = await this.data.deleteCat(id);
    if (e) {
      this.err.set(e);
      return;
    }
    this.err.set('');
    this.toast.show('تم حذف القسم');
  }
}
