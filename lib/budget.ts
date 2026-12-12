// lib/budget.ts — "I've got $40. What does it buy?"
// Pure: works on the menu-price board (lib/menuPrices.ts), never invents a
// price. Out-the-door prices only, so the answer is what leaves your wallet.
// No import from lib/menuPrices: it reads a server key, and this file runs in
// the browser (tests/unit/clientSecrets.test.ts). These shapes are the subset
// of its CheapestBoard / CheapestItem that the budget needs.
export type RefUnit = "eighth" | "cart_1g" | "gummies_100mg";
export type CheapestItem = { ref: RefUnit; listingSlug: string; storeName: string; city: string; citySlug: string; otd: number };
export type CheapestBoard = { byRef: Record<RefUnit, CheapestItem[]> };

export const BUDGET_UNITS: RefUnit[] = ["eighth", "cart_1g", "gummies_100mg"];
export const UNIT_LABEL: Record<RefUnit, string> = {
  eighth: "Eighth of flower",
  cart_1g: "1g vape cartridge",
  gummies_100mg: "100mg of gummies",
};
export const money = (n: number) => `$${n.toFixed(2)}`;

export type BudgetPick = {
  ref: RefUnit;
  item: CheapestItem;   // the cheapest store for this unit in scope
  qty: number;          // how many of that unit the budget covers there
  left: number;         // change left over, out the door
  storesInBudget: number;
};

export const BUDGET_PRESETS = [20, 40, 60, 100] as const;

/** Clamp a typed amount to something sane; NaN/empty → null. */
export function parseBudget(v: string | number | null | undefined): number | null {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(Math.round(n * 100) / 100, 1000);
}

/** For each unit, the cheapest store within the budget (optionally one town). */
export function budgetPicks(board: CheapestBoard, amount: number, citySlug?: string | null): BudgetPick[] {
  const out: BudgetPick[] = [];
  for (const ref of BUDGET_UNITS) {
    const rows = board.byRef[ref].filter((r) => !citySlug || r.citySlug === citySlug);
    const fits = rows.filter((r) => r.otd <= amount).sort((a, b) => a.otd - b.otd);
    if (!fits.length) continue;
    const item = fits[0];
    const qty = Math.floor(amount / item.otd);
    out.push({ ref, item, qty, left: Math.round((amount - qty * item.otd) * 100) / 100, storesInBudget: fits.length });
  }
  return out;
}

/** The lowest out-the-door price on the board for a unit, for the "not enough" line. */
export function cheapestFor(board: CheapestBoard, ref: RefUnit, citySlug?: string | null): CheapestItem | null {
  const rows = board.byRef[ref].filter((r) => !citySlug || r.citySlug === citySlug);
  return rows.reduce<CheapestItem | null>((m, r) => (!m || r.otd < m.otd ? r : m), null);
}
