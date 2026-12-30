// The Puff Price on the homepage (Dec 29, 2026; Matthew: "All five today").
// Right after the hero: pick a budget and land on "Everything that fits" in
// your town, or check a shelf price, or compare. Plain links, no client code,
// so the home page stays cached.
import Link from "next/link";
import { brand } from "../../../lib/brand";
import { CENTRAL_IL_CITIES } from "../../../lib/constants/regions";

export const BUDGETS = [20, 40, 60, 100];

export function budgetHref(amount: number, town: string | null): string {
  const q = new URLSearchParams({ b: String(amount) });
  if (town) q.set("town", town);
  return `/budget?${q.toString()}#bb-h`;
}

// Dec 30, 2026 (parking-lot test): "Compare" opened the all-Central-IL list, so a
// shopper near Peoria saw a Springfield store first. With a known scope town it
// opens that town's list (stores within 15 miles); otherwise the whole region.
export function compareHref(town: string | null): string {
  const t = town?.trim().toLowerCase();
  const c = t ? CENTRAL_IL_CITIES.find((x) => x.name.toLowerCase() === t) : undefined;
  return c ? `/cheapest/${c.slug}` : "/cheapest";
}

// Dec 30, 2026 (GPT-1's distribution pick): the same town scope for Find this product.
export function findHref(town: string | null): string {
  const t = town?.trim().toLowerCase();
  const c = t ? CENTRAL_IL_CITIES.find((x) => x.name.toLowerCase() === t) : undefined;
  return c ? `/find-product?town=${c.slug}` : "/find-product";
}

// Dec 29, 2026 (Matthew: the box felt "abrasive" and broke the page's flow):
// no card, no border, one main button. The name sits in the small label; the
// headline says the benefit.
export default function PuffPriceBox({ town, heading = "h2", from = "home" }: { town: string | null; heading?: "h2" | "h3"; from?: string }) {
  const H = heading;
  return (
    <section className="g-pp" aria-labelledby={`g-pp-h-${from}`}>
      <div className="g-wrap g-pp-in">
        <div className="g-pp-copy">
          <div className="g-eyebrow">{brand.otd.name}</div>
          <H id={`g-pp-h-${from}`} className="g-pp-h">Know what you&apos;ll pay, tax in.</H>
          <p>Set a budget. We&apos;ll show what fits{town ? ` in ${town}` : ""}, tax in.</p>
        </div>
        <div className="g-pp-ask">
          <div className="g-pp-row">
            <span className="g-pp-k">I&apos;ve got</span>
            {BUDGETS.map((b) => (
              <Link key={b} href={budgetHref(b, town)} className={b === 40 ? "g-pp-amt on" : "g-pp-amt"} data-track="puff_budget" data-track-from={from}>${b}</Link>
            ))}
          </div>
          <Link className="g-pp-go" href={budgetHref(40, town)} data-track="puff_budget" data-track-from={`${from}-go`}>Show me what $40 gets →</Link>
          <div className="g-pp-more">
            <Link href="/illinois-cannabis-tax-calculator" data-track="puff_way" data-track-from={`${from}-shelf`}>Check a shelf price</Link>
            <Link href={compareHref(town)} data-track="puff_way" data-track-from={`${from}-compare`}>Compare {brand.otd.name}s</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
