// The Puff Price on the homepage (Dec 29, 2026; Matthew: "All five today").
// Right after the hero: pick a budget and land on "Everything that fits" in
// your town, or check a shelf price, or compare. Plain links, no client code,
// so the home page stays cached.
import Link from "next/link";
import { brand } from "../../../lib/brand";

export const BUDGETS = [20, 40, 60, 100];

export function budgetHref(amount: number, town: string | null): string {
  const q = new URLSearchParams({ b: String(amount) });
  if (town) q.set("town", town);
  return `/budget?${q.toString()}#bb-h`;
}

export default function PuffPriceBox({ town, heading = "h2", from = "home" }: { town: string | null; heading?: "h2" | "h3"; from?: string }) {
  const H = heading;
  return (
    <section className="g-sec g-pp" aria-labelledby="g-pp-h">
      <div className="g-wrap">
        <div className="g-pp-card">
          <div className="g-pp-copy">
            <div className="g-eyebrow">Only on PuffPrice</div>
            <H id="g-pp-h" className="g-display">What&apos;s your {brand.otd.name}?</H>
            <p>{brand.otd.promise} Got a budget? We&apos;ll find what fits{town ? ` in ${town}` : ""}.</p>
          </div>
          <div className="g-pp-ask">
            <span className="g-pp-k">I&apos;ve got</span>
            <div className="g-pp-chips" role="group" aria-label="Pick a budget">
              {BUDGETS.map((b) => (
                <Link key={b} href={budgetHref(b, town)} data-track="puff_budget" data-track-from={from}>${b}</Link>
              ))}
            </div>
            <div className="g-pp-more">
              <Link href="/illinois-cannabis-tax-calculator" data-track="puff_way" data-track-from={`${from}-shelf`}>Saw a shelf price? Check it →</Link>
              <Link href="/cheapest" data-track="puff_way" data-track-from={`${from}-compare`}>Compare {brand.otd.name}s →</Link>
              <Link href={brand.otd.hub} data-track="puff_way" data-track-from={`${from}-hub`}>How it works →</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
