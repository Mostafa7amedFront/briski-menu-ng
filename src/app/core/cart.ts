import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Store } from './store';

export type CartLine = {
  id: string;
  name: string;
  price: number;
  q: number;
  image?: string;
  oldPrice?: number;
  isBundle?: boolean;
  /** لو السطر عرض: المنتجات اللي جواه */
  contents?: { name: string; q: number }[];
};

/**
 * السلة: بتخزن بس الـ id والكمية في localStorage، والخطوط بتتحل
 * من المنتجات اللي جاية من الداتابيز (Store) — عشان المنتج العادي
 * اللي العميل بيضيفه من المنيو يظهر في السلة صح.
 */
@Injectable({ providedIn: 'root' })
export class Cart {
  private readonly store = inject(Store);

  readonly qty = signal<Record<string, number>>(load('briski-cart'));
  readonly bundleQty = signal<Record<string, number>>(load('briski-bundles'));

  readonly lines = computed<CartLine[]>(() => {
    const q = this.qty();
    const bq = this.bundleQty();
    const out: CartLine[] = [];
    for (const [id, n] of Object.entries(q)) {
      if (!n) continue;
      const p = this.store.product(id);
      if (!p) continue;
      out.push({ id: p.id, name: p.name, price: p.price, q: n, image: p.image, oldPrice: p.oldPrice });
    }
    for (const o of this.store.activeOffers()) {
      const n = bq[o.id] || 0;
      if (!n) continue;
      const inside = o.items.map((i) => `${i.q} ${i.name}`).join(' + ');
      out.push({
        id: 'b-' + o.id,
        name: 'عرض: ' + o.title + (inside ? ' (' + inside + ')' : ''),
        price: o.price,
        q: n,
        image: o.image,
        isBundle: true,
        contents: o.items,
      });
    }
    return out;
  });

  readonly count = computed(() => this.lines().reduce((s, l) => s + l.q, 0));
  readonly subtotal = computed(() => this.lines().reduce((s, l) => s + l.q * l.price, 0));
  readonly delivery = computed(() => (this.count() ? this.store.deliveryFee() : 0));
  readonly total = computed(() => this.subtotal() + this.delivery());

  /** عدد المنتجات اللي في السلة ومش موجودة في الداتابيز (اتشالت من المنيو). */
  readonly missing = computed(() => {
    const q = this.qty();
    return Object.keys(q).filter((id) => q[id] > 0 && !this.store.product(id)).length;
  });

  constructor() {
    effect(() => {
      try {
        localStorage.setItem('briski-cart', JSON.stringify(this.qty()));
        localStorage.setItem('briski-bundles', JSON.stringify(this.bundleQty()));
      } catch {
        /* ignore */
      }
    });
  }

  of(id: string): number {
    if (id.startsWith('b-')) return this.bundleQty()[id.slice(2)] || 0;
    return this.qty()[id] || 0;
  }

  add(id: string) {
    this.change(id, 1);
  }

  addBundle(id: string) {
    this.bundleQty.update((c) => ({ ...c, [id]: (c[id] || 0) + 1 }));
  }

  change(id: string, d: number) {
    if (id.startsWith('b-')) {
      const key = id.slice(2);
      this.bundleQty.update((c) => {
        const q = Math.max(0, (c[key] || 0) + d);
        const x = { ...c };
        if (q) x[key] = q;
        else delete x[key];
        return x;
      });
      return;
    }
    this.qty.update((c) => {
      const q = Math.max(0, (c[id] || 0) + d);
      const x = { ...c };
      if (q) x[id] = q;
      else delete x[id];
      return x;
    });
  }

  clear() {
    this.qty.set({});
    this.bundleQty.set({});
  }
}

function load(key: string): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}');
  } catch {
    return {};
  }
}
