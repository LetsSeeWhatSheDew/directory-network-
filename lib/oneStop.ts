// lib/oneStop.ts — "One stop" (week 2's free tool, built early on Matthew's
// "Build it now", Dec 29, 2026). Pick what you want; find the one store near
// you with the lowest Puff Price for the whole list, tax in, then directions.
// Pure and browser-safe: the page builds OneStopTown rows on the server from
// today's menu reads (same reads as /good-price).
import type { RefUnit } from "./goodPrice";

export type OneStopItem = { otd: number; pretax: number; product: string };
export type OneStopStore = {
  slug: string;
  name: string;
  city: string;
  lat: number | null;
  lng: number | null;
  /** ISO time of the store's newest menu read we used (null if unknown). */
  readAt: string | null;
  /** Each size's cheapest at this store, tax in for the store's town. */
  items: Partial<Record<RefUnit, OneStopItem>>;
};
export type OneStopTown = {
  slug: string;
  name: string;
  stores: OneStopStore[];
  /** Licensed stores within 15 miles, read or not (0 when unknown). */
  allStores: number;
};

export const ONE_STOP_SIZES: ReadonlyArray<{ ref: RefUnit; label: string; word: string }> = [
  { ref: "eighth", label: "Eighth", word: "eighth" },
  { ref: "cart_1g", label: "1g cart", word: "1g cart" },
  { ref: "gummies_100mg", label: "100mg gummies", word: "100mg gummies" },
];

const cents = (n: number) => Number(n.toFixed(2));

/** Group a town's menu items into stores, each with its cheapest per size. */
export function storesFromItems(
  items: ReadonlyArray<{ ref: RefUnit; listingSlug: string; storeName: string; city: string; otd: number; pretax: number; product: string; brand?: string | null; lat?: number | null; lng?: number | null; checkedAt?: string | null }>
): OneStopStore[] {
  const by = new Map<string, OneStopStore>();
  for (const i of items) {
    if (!Number.isFinite(i.otd) || i.otd <= 0) continue;
    let s = by.get(i.listingSlug);
    if (!s) {
      s = { slug: i.listingSlug, name: i.storeName, city: i.city, lat: i.lat ?? null, lng: i.lng ?? null, readAt: null, items: {} };
      by.set(i.listingSlug, s);
    }
    if (i.checkedAt && (!s.readAt || i.checkedAt > s.readAt)) s.readAt = i.checkedAt;
    const cur = s.items[i.ref];
    if (!cur || i.otd < cur.otd) {
      const brand = (i.brand || "").trim();
      const name = (i.product || "").trim();
      // Menus often repeat the brand in the product name ("nuEra Gelato" by nuEra): say it once.
      const label = brand && !name.toLowerCase().startsWith(brand.toLowerCase()) ? `${brand} ${name}` : name || brand;
      s.items[i.ref] = { otd: cents(i.otd), pretax: cents(i.pretax), product: label.trim() };
    }
  }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export type OneStopRow = { store: OneStopStore; total: number; lines: { ref: RefUnit; item: OneStopItem }[] };

/** Stores that list every picked size, cheapest whole list first; plus how many stores miss something. */
export function rankOneStop(stores: ReadonlyArray<OneStopStore>, picks: ReadonlyArray<RefUnit>): { rows: OneStopRow[]; missing: number } {
  if (!picks.length) return { rows: [], missing: 0 };
  const rows: OneStopRow[] = [];
  let missing = 0;
  for (const s of stores) {
    const lines = picks.map((ref) => ({ ref, item: s.items[ref] }));
    if (lines.some((l) => !l.item)) {
      missing++;
      continue;
    }
    const full = lines as { ref: RefUnit; item: OneStopItem }[];
    rows.push({ store: s, lines: full, total: cents(full.reduce((t, l) => t + l.item.otd, 0)) });
  }
  rows.sort((a, b) => a.total - b.total || a.store.name.localeCompare(b.store.name));
  return { rows, missing };
}

const READ_FMT = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "short", hour: "numeric", minute: "2-digit" });

/** "Tue 9:40 PM" in Central time: the same on the server and in the browser. */
export function readLabel(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : READ_FMT.format(d);
}

export function directionsTo(s: Pick<OneStopStore, "lat" | "lng" | "name" | "city">): string {
  if (s.lat != null && s.lng != null) return `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${s.name}, ${s.city}, IL`)}`;
}
