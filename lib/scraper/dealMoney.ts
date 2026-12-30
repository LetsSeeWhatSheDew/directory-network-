// lib/scraper/dealMoney.ts
// =============================================================================
// What money a deal card can honestly show, in the store's own numbers.
//
// Why (Matthew, Dec 30, 2026): "I do think it's also a disservice that there's
// no dollar amount on any other cards. It's just a percentage off." and, from
// the day before, "i want them right, accurate, not fake". The homepage round
// with GPT-1 (sales) and GPT-2 (QA) on Dec 30 agreed one money language with
// two labels that never mix:
//   SHELF PRICE · $X · BEFORE TAX   the store's own posted or listed price
//   PUFF PRICE · $X · TAX IN        only when the exact item AND its tax type
//                                   are known (dealCost.taxTierOf)
// and this table, in this order:
//   sold out on the store's page    -> "sold_out"   (never the featured offer)
//   multi-buy / bundle              -> "offer"      the store's offer, before tax
//   one exact item, tax type known  -> "puff"       PUFF PRICE + SHELF PRICE
//   one exact item, tax not certain -> "shelf"      SHELF PRICE only
//   several items, one sale price   -> "same_price" "Two listed eighths: $30 each · before tax"
//                                                   (+ PUFF PRICE each when every item's tax is known)
//   several items, all priced,      -> "range"      "Store-listed sale prices from $X to $Y · before tax"
//     one kind of product (a whole store's range says nothing: "varies")
//   a price in the deal's own words -> "shelf"      SHELF PRICE (the store's number; its item isn't matched)
//   percent or $ off, no item list  -> "varies"     "Item prices vary"
//   nothing usable                  -> "none"       "No single item price posted"
// A percent is never turned into a dollar figure: if the store hasn't shown the
// number, neither do we. Several items never borrow the cheapest one's price.
//
// The caller passes only the store's products from its latest good menu read
// (store_products.last_seen_at within 36 hours), so a stale price never counts.
// Pure: no I/O.
// =============================================================================

import { BUNDLE, dealCostFromMenu, itemsUnderSpecial, type PricedItem } from "./dealCost";
import { statedPrices, type StatedPrice } from "./dealDetail";
import type { StoreProduct } from "./storeProducts";

export type MoneyKind = "puff" | "shelf" | "same_price" | "range" | "offer" | "varies" | "none" | "sold_out";

export type DealMoney = {
  kind: MoneyKind;
  /** The card's money lines, top to bottom, in the agreed words. */
  lines: string[];
  /** Tax in, only when the exact item(s) and tax type are known. */
  puffPrice: number | null;
  /** Before tax: the one price, or the low end of a range. */
  shelfPrice: number | null;
  /** Before tax: the high end of a range. */
  shelfHigh: number | null;
  /** Items the store lists under its special, when it lists any. */
  itemCount: number | null;
  source: "menu_special" | "menu_sale" | "deal_words" | null;
  /** Plain words: why this is what the card shows. */
  why: string;
};

/** "$30" for whole dollars, "$24.50" otherwise. */
export function money(n: number): string {
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? `$${r}` : `$${r.toFixed(2)}`;
}

const COUNT_WORD = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const countWord = (n: number) => COUNT_WORD[n] ?? String(n);

/** The plural for a group of same-size items, from the menu's own sizes. */
function groupNoun(items: StoreProduct[]): string {
  const g = items[0]?.grams;
  if (g != null && items.every((p) => p.grams != null && Math.abs(p.grams - g) < 0.01)) {
    if (Math.abs(g - 3.5) < 0.01) return "eighths";
    if (Math.abs(g - 7) < 0.01) return "quarters";
    if (Math.abs(g - 14) < 0.01) return "half ounces";
    if (Math.abs(g - 28) < 0.01) return "ounces";
  }
  return "items";
}

/** The store's own multi-buy offer, e.g. "2 for $100", or null. */
function offerWords(words: string): string | null {
  const m = words.match(/\b(\d+)\s*(?:for|\/)\s*\$\s?(\d+(?:\.\d{1,2})?)/i);
  return m ? `${m[1]} for ${money(Number(m[2]))}` : null;
}

const base = (kind: MoneyKind, lines: string[], why: string, extra: Partial<DealMoney> = {}): DealMoney => ({
  kind, lines, why, puffPrice: null, shelfPrice: null, shelfHigh: null, itemCount: null, source: null, ...extra,
});

const puffLines = (otd: number, pretax: number, each = "") => [
  `PUFF PRICE · ${money(otd)}${each} · TAX IN`,
  `SHELF PRICE · ${money(pretax)}${each} · BEFORE TAX`,
];

/** The money one deal card can honestly show. See the table at the top. */
export function dealMoney(opts: {
  /** The deal's title as PuffPrice lists it (the store's special name). */
  dealName: string;
  /** deal_details.store_text, or the title when there's no detail row. */
  storeText: string;
  finePrint?: string | null;
  statedPrices?: StatedPrice[];
  soldOut?: boolean | null;
  /** The store's products from its latest good menu read (36 hours). */
  products: StoreProduct[];
  city: string;
  storeSlug?: string | null;
}): DealMoney {
  const words = `${opts.dealName} ${opts.storeText} ${opts.finePrint || ""}`;
  // No detail row yet: read the prices from the store's line the same way the reader does.
  const prices = opts.statedPrices ?? statedPrices(opts.storeText);

  if (opts.soldOut) return base("sold_out", [], "the store's own page shows this special sold out");

  if (BUNDLE.test(words)) {
    const offer = offerWords(words);
    return offer
      ? base("offer", [`${offer} · before tax`], "a multi-buy: the store's own offer, no per-item total made up")
      : base("varies", ["Item prices vary"], "a multi-buy with no price in the store's words");
  }

  // 1. The store's own link: items its menu lists under this special.
  const special = itemsUnderSpecial({ dealName: opts.dealName, products: opts.products, city: opts.city, storeSlug: opts.storeSlug });
  if (special.count === 1) {
    const it = special.items[0];
    const priced = special.priced[0] as PricedItem | undefined;
    if (priced) {
      return base("puff", puffLines(priced.outTheDoor, priced.pretax), `one item under the store's special: ${priced.name}`, {
        puffPrice: priced.outTheDoor, shelfPrice: priced.pretax, itemCount: 1, source: "menu_special",
      });
    }
    if (it.price_sale != null) {
      return base("shelf", [`SHELF PRICE · ${money(it.price_sale)} · BEFORE TAX`], `one item under the store's special (${it.name}); its tax type isn't certain`, {
        shelfPrice: it.price_sale, itemCount: 1, source: "menu_special",
      });
    }
    return base("none", ["No single item price posted"], `the store lists ${it.name} under this special but shows no sale price`, { itemCount: 1 });
  }
  if (special.count > 1) {
    const sale = special.items.map((p) => p.price_sale);
    if (sale.every((x): x is number => x != null)) {
      const lo = Math.min(...sale);
      const hi = Math.max(...sale);
      const n = special.count;
      if (hi - lo < 0.005) {
        const lines = [`${countWord(n)} listed ${groupNoun(special.items)}: ${money(lo)} each · before tax`];
        const otds = special.priced.map((p) => p.outTheDoor);
        const allTaxed = special.priced.length === n && otds.every((x) => Math.abs(x - otds[0]) < 0.005);
        if (allTaxed) lines.unshift(`PUFF PRICE · ${money(otds[0])} each · TAX IN`);
        return base("same_price", lines, `${n} items under the store's special, all ${money(lo)}`, {
          puffPrice: allTaxed ? otds[0] : null, shelfPrice: lo, itemCount: n, source: "menu_special",
        });
      }
      // A range only for one kind of product (e.g. carts, gummies). Across a whole store
      // ("$2 to $300") it's true but tells a shopper nothing.
      const kinds = new Set(special.items.map((p) => (p.category || "").trim().toLowerCase()));
      if (kinds.size === 1 && !kinds.has("")) {
        return base("range", [`Store-listed sale prices from ${money(lo)} to ${money(hi)} · before tax`], `${n} items under the store's special, each with its own sale price`, {
          shelfPrice: lo, shelfHigh: hi, itemCount: n, source: "menu_special",
        });
      }
      return base("varies", ["Item prices vary"], `${n} items of different kinds under the store's special`, { itemCount: n });
    }
    return base("varies", ["Item prices vary"], `the store lists ${special.count} items under this special, not all with a sale price`, { itemCount: special.count });
  }

  // 2. The deal's own words naming one menu item (or the menu's sale price for it).
  const cost = dealCostFromMenu({
    dealName: opts.dealName, storeText: opts.storeText, finePrint: opts.finePrint, statedPrices: prices,
    products: opts.products, city: opts.city, storeSlug: opts.storeSlug,
  });
  if (cost.ok) {
    return base("puff", puffLines(cost.outTheDoor, cost.pretax), `the deal names one menu item: ${cost.product.name}`, {
      puffPrice: cost.outTheDoor, shelfPrice: cost.pretax, source: cost.source === "menu_special" ? "menu_special" : cost.source,
    });
  }

  // 3. A plain price in the store's words, its item not matched on the menu.
  const stated = prices.filter((x) => x.role !== "regular" && !/ for |off/i.test(x.text));
  const one = stated.find((x) => x.role === "sale") ?? (stated.length === 1 ? stated[0] : null);
  if (one) {
    return base("shelf", [`SHELF PRICE · ${money(one.amount)} · BEFORE TAX`], `the store states ${money(one.amount)}; ${cost.reason}`, {
      shelfPrice: one.amount, source: "deal_words",
    });
  }

  if (/\d\s*%|\$\s?\d+(?:\.\d+)?\s*off\b/i.test(words)) {
    return base("varies", ["Item prices vary"], "a percent or dollars off with no items listed under it");
  }
  return base("none", ["No single item price posted"], cost.reason);
}
