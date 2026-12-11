import { Injectable, computed, inject } from '@angular/core';
import { Store } from './store';

/**
 * واجهة قديمة للتعامل مع المنيو، بقت بتقرأ من Store (الداتابيز).
 * سايبينها عشان الصفحات القديمة اللي بتستعملها تفضل شغالة.
 */
@Injectable({ providedIn: 'root' })
export class MenuData {
  private readonly store = inject(Store);

  readonly cats = this.store.cats;
  readonly items = this.store.products;
  readonly loading = this.store.loading;
  readonly failed = this.store.failed;

  readonly popular = computed(() => {
    const out = this.store.products().slice(0, 6);
    return out;
  });

  async load(force = false) {
    await this.store.loadMenu(force);
  }

  item(id: string) {
    return this.store.product(id);
  }
}
