// lib/priceCheck.ts: the Central Illinois Price Check, town by town. For each
// town and size, the "typical" price is the median of each store's cheapest
// out-the-door price there (from getCheapestBoard). Pure, so it's tested;
// used by /cheapest and scripts/price-check.ts.
import { REF_UNITS, cleanBrand, cleanProduct, getCheapestBoard, type CheapestBoard, type RefUnit } from "./menuPrices";

export const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export type TownRow = { city: string; cells: Record<RefUnit, { typical: number; stores: number } | null> };

/** One row per town with any fresh menu price, plus the region row first. */
export function townTable(board: CheapestBoard): { region: TownRow; towns: TownRow[] } {
  const cell = (xs: number[]) => (xs.length ? { typical: median(xs), stores: xs.length } : null);
  const cities = new Set<string>();
  for (const r of REF_UNITS) for (const i of board.byRef[r]) cities.add(i.city);
  const row = (city: string | null): TownRow => ({
    city: city ?? "All Central IL",
    cells: Object.fromEntries(REF_UNITS.map((r) => [r, cell(board.byRef[r].filter((i) => !city || i.city === city).map((i) => i.otd))])) as TownRow["cells"],
  });
  const towns = [...cities].map((c) => row(c)).sort((a, b) => (a.cells.eighth?.typical ?? 999) - (b.cells.eighth?.typical ?? 999) || a.city.localeCompare(b.city));
  return { region: row(null), towns };
}

// -----------------------------------------------------------------------------
// The monthly Price Check (/price-check). A month is a frozen snapshot of the
// town table above plus the cheapest store per item, taken from one menu read
// and stored in lib/priceCheckArchive.ts, so a number a reporter quotes on the
// 3rd still matches the page on the 30th. Nothing here averages across
// products: "typical" is the same median of each store's cheapest price.
// -----------------------------------------------------------------------------

export type PriceLow = { otd: number; store: string; slug: string; brand: string | null; product: string };
export type PriceCell = { typical: number; stores: number; low: PriceLow } | null;
/** One store's cheapest product at one size in the snapshot: the numbers each
 *  median is taken from, kept so anyone can redo it (from January 2027). */
export type PriceStore = { slug: string; store: string; city: string; shelf: number; otd: number; brand: string | null; product: string };
export type PriceCheckRow = { city: string; cells: Record<RefUnit, PriceCell> };
export type PriceCheckMonth = {
  /** "2026-12" */
  month: string;
  /** "December 2026" */
  label: string;
  /** Oldest and newest menu read in the snapshot (ISO). */
  readFrom: string;
  readTo: string;
  /** Stores with at least one fresh menu price in the snapshot. */
  storesRead: number;
  /** Licensed Central IL stores PuffPrice listed that month. */
  storesListed: number;
  stores: { slug: string; name: string; city: string }[];
  /** A dated correction shown at the top of the month, when one was needed. */
  correction?: string;
  /** Every store's price per size, cheapest first (absent before January 2027). */
  prices?: Record<RefUnit, PriceStore[]>;
  region: PriceCheckRow;
  towns: PriceCheckRow[];
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-12" -> "December 2026"; null for anything else. */
export function monthLabel(month: string): string | null {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m || +m[2] < 1 || +m[2] > 12) return null;
  return `${MONTHS[+m[2] - 1]} ${m[1]}`;
}

/** Freeze one menu read into a month's Price Check. Null when nothing was read. */
export function buildPriceCheck(board: CheapestBoard, opts: { month: string; storesListed: number }): PriceCheckMonth | null {
  const label = monthLabel(opts.month);
  if (!label || !board.newest || !board.oldest) return null;
  const t = townTable(board);
  const lowOf = (ref: RefUnit, city: string | null): PriceLow | null => {
    const items = board.byRef[ref].filter((i) => !city || i.city === city);
    if (!items.length) return null;
    const i = items.reduce((a, b) => (b.otd < a.otd || (b.otd === a.otd && b.storeName < a.storeName) ? b : a));
    return { otd: i.otd, store: i.storeName, slug: i.listingSlug, brand: cleanBrand(i.brand), product: cleanProduct(i.product, i.brand) };
  };
  const freeze = (row: TownRow, city: string | null): PriceCheckRow => ({
    city: row.city,
    cells: Object.fromEntries(
      REF_UNITS.map((r) => {
        const c = row.cells[r];
        const low = lowOf(r, city);
        return [r, c && low ? { typical: c.typical, stores: c.stores, low } : null];
      })
    ) as PriceCheckRow["cells"],
  });
  const stores = new Map<string, { slug: string; name: string; city: string }>();
  for (const r of REF_UNITS) for (const i of board.byRef[r]) stores.set(i.listingSlug, { slug: i.listingSlug, name: i.storeName, city: i.city });
  return {
    month: opts.month,
    label,
    readFrom: board.oldest,
    readTo: board.newest,
    storesRead: stores.size,
    storesListed: opts.storesListed,
    stores: [...stores.values()].sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name)),
    prices: Object.fromEntries(
      REF_UNITS.map((r) => [
        r,
        board.byRef[r]
          .map((i) => ({ slug: i.listingSlug, store: i.storeName, city: i.city, shelf: i.pretax, otd: i.otd, brand: cleanBrand(i.brand), product: cleanProduct(i.product, i.brand) }))
          .sort((a, b) => a.otd - b.otd || a.store.localeCompare(b.store)),
      ])
    ) as Record<RefUnit, PriceStore[]>,
    region: freeze(t.region, null),
    towns: t.towns.map((row) => freeze(row, row.city)),
  };
}

const usd = (n: number) => `$${n.toFixed(2)}`;
const ITEM_WORDS: Record<RefUnit, string> = { eighth: "an eighth of flower", cart_1g: "a 1g vape cart", gummies_100mg: "100mg of gummies" };

/** The quotable lead, built only from the snapshot: "In December 2026, the
 *  typical out-the-door price in Central Illinois was an eighth of flower
 *  $24.94, ... at the 17 dispensaries whose menus we read." */
export function priceCheckLead(m: PriceCheckMonth): string {
  const parts = REF_UNITS.filter((r) => m.region.cells[r]).map((r) => `${ITEM_WORDS[r]} ${usd(m.region.cells[r]!.typical)}`);
  if (!parts.length) return "";
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  return `In ${m.label}, the typical price with tax in Central Illinois was ${list}, at the ${m.storesRead} dispensaries whose menus we read.`;
}

/** "Saturday, December 12, 2026, 5:09 AM to 12:16 PM Central" */
export function readWindow(m: Pick<PriceCheckMonth, "readFrom" | "readTo">): string {
  const tz = "America/Chicago";
  const a = new Date(m.readFrom), b = new Date(m.readTo);
  const day = (d: Date) => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: tz });
  const time = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
  return day(a) === day(b) ? `${day(a)}, ${time(a)} to ${time(b)} Central` : `${day(a)}, ${time(a)}, to ${day(b)}, ${time(b)} Central`;
}

export function cityOfStore(m: PriceCheckMonth, slug: string): string {
  return m.stores.find((s) => s.slug === slug)?.city || "";
}

/** Gap between the cheapest and the priciest towns' typical price for one
 *  item, compared in whole cents (towns tied at either end are all listed);
 *  null under two towns. */
export function townSpread(m: PriceCheckMonth, r: RefUnit): { lo: PriceCheckRow[]; hi: PriceCheckRow[]; loPrice: number; hiPrice: number; gap: number } | null {
  const rows = m.towns.filter((t) => t.cells[r]);
  if (rows.length < 2) return null;
  const cents = (t: PriceCheckRow) => Math.round(t.cells[r]!.typical * 100);
  const min = Math.min(...rows.map(cents)), max = Math.max(...rows.map(cents));
  const byName = (a: PriceCheckRow, b: PriceCheckRow) => a.city.localeCompare(b.city);
  return {
    lo: rows.filter((t) => cents(t) === min).sort(byName),
    hi: rows.filter((t) => cents(t) === max).sort(byName),
    loPrice: min / 100,
    hiPrice: max / 100,
    gap: (max - min) / 100,
  };
}

/** Read today's menus and freeze them (the monthly run). Needs network; see lib/priceCheckArchive.ts. */
export async function readPriceCheck(month: string, storesListed: number): Promise<PriceCheckMonth | null> {
  return buildPriceCheck(await getCheapestBoard({ strict: true }), { month, storesListed });
}
