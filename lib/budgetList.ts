// lib/budgetList.ts — "Everything that fits" on /budget (Dec 27, 2026). Server only.
// "I've got $40": everything we can price out the door, cheapest first.
// Two honest sources, nothing guessed:
//   - menu prices (lib/menuPrices board): each store's cheapest eighth, 1g cart
//     and 100mg gummies, tax in for that store's town;
//   - deals that state a price ("$25 eighths", "2 for $60"), via otdFor.
// Percent-off deals have no price, so they can't say what fits a budget; they stay out.
import { thcAssumed, THC_ASSUMED_LABEL } from "./menuPrices";
import { orderHref, orderFrom, ORDER_TITLE } from "./orderLink";
import type { CheapestBoard, RefUnit } from "./menuPrices";
import type { BudgetItem, BudgetType } from "./budgetFilter";
import { otdFor, KIND_LABEL } from "./otd";
import { storeName, cleanDealTitle, type ExDeal } from "./exhale";

const REF_SIZE: Record<RefUnit, { size: string; type: BudgetType }> = {
  eighth: { size: "Eighth (3.5g)", type: "flower" },
  cart_1g: { size: "1g cart", type: "vape" },
  gummies_100mg: { size: "100mg gummies", type: "edible" },
};
const KIND_TYPE: Record<string, BudgetType> = { flower: "flower", preroll: "flower", vape: "vape", concentrate: "other", edible: "edible" };

const cents = (n: number) => Math.round(n * 100) / 100;

export function budgetList(board: CheapestBoard | null, deals: (ExDeal & { deal_id?: string; verified_at?: string | null; deal_title?: string | null })[]): BudgetItem[] {
  const out: BudgetItem[] = [];
  if (board) {
    for (const ref of Object.keys(REF_SIZE) as RefUnit[]) {
      for (const it of board.byRef[ref] || []) {
        if (!(it.otd > 0)) continue;
        out.push({
          id: `m:${ref}:${it.listingSlug}`,
          source: "menu",
          product: [it.brand, it.product].filter(Boolean).join(" ").trim() || REF_SIZE[ref].size,
          size: REF_SIZE[ref].size,
          store: it.storeName,
          city: it.city,
          otd: cents(it.otd),
          each: null,
          type: REF_SIZE[ref].type,
          href: `/dispensary/${it.listingSlug}`,
          checkedAt: it.checkedAt,
          note: thcAssumed(it) ? THC_ASSUMED_LABEL : null,
          order: (() => {
            const href = orderHref(it);
            return href ? { href, slug: it.listingSlug, from: orderFrom("budget", ref), title: ORDER_TITLE(it.storeName, it.product.replace(/\s+/g, " ").trim()) } : null;
          })(),
        });
      }
    }
  }
  for (const d of deals) {
    const o = otdFor(d);
    if (!o || !d.deal_id) continue;
    out.push({
      id: `d:${d.deal_id}`,
      source: "deal",
      product: cleanDealTitle(d.deal_title || "") || "Deal",
      size: o.qty > 1 ? `${o.qty} for` : KIND_LABEL[o.kind],
      store: storeName(d),
      city: String(d.city || o.city),
      otd: cents(o.total),
      each: o.each ? cents(o.each) : null,
      type: KIND_TYPE[o.kind] || "other",
      // The deal doesn't list THC: say what its tax was figured at (Matthew's "By product type", Dec 30).
      note: o.thcNote ? `THC not listed: taxed as ${o.thcNote}` : null,
      href: `/deal/${d.deal_id}`,
      checkedAt: d.verified_at || null,
    });
  }
  return out.sort((a, b) => a.otd - b.otd || a.store.localeCompare(b.store));
}
