import { useSyncExternalStore } from "react";

export interface CartLine {
  productId: string;
  slug: string;
  name: string;
  priceCents: number;
  currency: string;
  imageUrl: string | null;
  quantity: number;
}

const KEY = "an-cart-v1";
const EMPTY: CartLine[] = [];
let cache: CartLine[] | null = null;
const listeners = new Set<() => void>();

function read(): CartLine[] {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as CartLine[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: CartLine[]) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage blocked: the cart lives for this visit only */
  }
  listeners.forEach((l) => l());
}

export const cart = {
  add(line: Omit<CartLine, "quantity">) {
    const lines = read();
    const existing = lines.find((l) => l.productId === line.productId);
    write(
      existing
        ? lines.map((l) => (l.productId === line.productId ? { ...l, quantity: Math.min(l.quantity + 1, 10) } : l))
        : [...lines, { ...line, quantity: 1 }],
    );
  },
  setQuantity(productId: string, quantity: number) {
    write(
      read()
        .map((l) => (l.productId === productId ? { ...l, quantity: Math.max(0, Math.min(quantity, 10)) } : l))
        .filter((l) => l.quantity > 0),
    );
  },
  remove(productId: string) {
    write(read().filter((l) => l.productId !== productId));
  },
  clear() {
    write([]);
  },
};

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Cart lines; empty on the server and until the browser has hydrated. */
export function useCart(): CartLine[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
