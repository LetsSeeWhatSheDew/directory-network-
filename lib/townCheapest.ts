// lib/townCheapest.ts: the lowest Puff Price for one size at the stores IN one town,
// with every store tied at that total (Dec 30, 2026, GPT-2's parking-lot test: the
// Peoria answer named only Aroma Hill while Trinity on Glen had the same total).
// Pure, so it can be tested; the town page and its quick answers both use it.
import type { CheapestItem } from "./menuPrices";

export type TownCheapest = {
  /** The lowest total, tax in, in dollars. */
  otd: number;
  /** The shelf price behind it (stores tied on the total share it in one town). */
  pretax: number;
  /** One row per store at that total, in the board's order. */
  items: CheapestItem[];
};

const cents = (n: number) => Math.round(n * 100);

export function townCheapest(list: readonly CheapestItem[] | undefined, citySlug: string): TownCheapest | null {
  const here = (list || []).filter((x) => x.citySlug === citySlug && Number.isFinite(x.otd));
  if (!here.length) return null;
  const low = Math.min(...here.map((x) => cents(x.otd)));
  const seen = new Set<string>();
  const items = here.filter((x) => cents(x.otd) === low && !seen.has(x.listingSlug) && !!seen.add(x.listingSlug));
  return { otd: low / 100, pretax: items[0].pretax, items };
}

/** Brand + product without saying the brand twice ("Aeriz" + "Aeriz Hazelnut Cream 3.5g"). */
export function productName(it: { brand: string | null; product: string }): string {
  const p = it.product.replace(/\s+/g, " ").trim();
  const b = (it.brand || "").replace(/\s+/g, " ").trim();
  if (!b || p.toLowerCase().startsWith(b.toLowerCase())) return p;
  return `${b} ${p}`.trim();
}

/** "Aroma Hill Peoria", "A and B", "A, B and C". */
export function joinStores(names: readonly string[]): string {
  if (names.length <= 1) return names[0] || "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
