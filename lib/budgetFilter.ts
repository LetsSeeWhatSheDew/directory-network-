// lib/budgetFilter.ts — the browser half of "Everything that fits" on /budget.
// No imports on purpose: it runs in the browser (tests/unit/clientSecrets.test.ts).
export type BudgetType = "flower" | "vape" | "edible" | "other";
export type BudgetItem = {
  id: string;
  source: "menu" | "deal";
  product: string;
  size: string;
  store: string;
  city: string;
  otd: number;
  each: number | null;
  type: BudgetType;
  href: string;
  checkedAt: string | null;
  /** A plain caveat for the row, e.g. "THC not listed: taxed as over 35%". */
  note?: string | null;
  /** Menu rows: the store's own menu (lib/orderLink.ts) and the tap's labels. */
  order?: { href: string; slug: string; from: string; title: string } | null;
};

/** What fits: at or under the budget, optional town and type, cheapest first. */
export function withinBudget(items: BudgetItem[], budget: number, opts: { city?: string | null; type?: BudgetType | "all" } = {}): BudgetItem[] {
  if (!(budget > 0)) return [];
  return items.filter(
    (i) => i.otd <= budget && (!opts.city || i.city === opts.city) && (!opts.type || opts.type === "all" || i.type === opts.type),
  );
}
