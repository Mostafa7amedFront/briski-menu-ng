
import { Injectable, computed, effect, signal } from '@angular/core';
import { CATEGORIES, DELIVERY_FEE, Item, OFFER_ITEMS } from './menu';

const ALL: Item[] = [...CATEGORIES.flatMap((c) => c.items), ...OFFER_ITEMS];

@Injectable({ providedIn: 'root' })
export class Cart {
  readonly qty = signal<Record<string, number>>(load());

  readonly lines = computed(() => {
    const q = this.qty();
    return ALL.filter((i) => (q[i.id] || 0) > 0).map((i) => ({ ...i, q: q[i.id] }));
  });
  readonly count = computed(() => this.lines().reduce((s, l) => s + l.q, 0));
  readonly subtotal = computed(() => this.lines().reduce((s, l) => s + l.q * l.price, 0));
  readonly delivery = computed(() => (this.count() ? DELIVERY_FEE : 0));
  readonly total = computed(() => this.subtotal() + this.delivery());

  constructor() {
    effect(() => {
      try {
        localStorage.setItem('briski-cart', JSON.stringify(this.qty()));
      } catch {
        /* ignore */
      }
    });
  }

  of(id: string): number {
    return this.qty()[id] || 0;
  }

  change(id: string, d: number) {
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
  }
}

function load(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem('briski-cart') || '{}');
  } catch {
    return {};
  }
}
