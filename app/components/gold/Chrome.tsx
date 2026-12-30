import Link from "next/link";
import { PrerollLockup } from "./Mark";
import { Leaf } from "./Art";
import CityChip from "./CityChip";

const MENU: [string, string][] = [
  ["Today's deals", "/deals"],
  ["Deals by town", "/dispensaries"],
  ["Search", "/search"],
  ["Puff Price", "/puff-price"],
  ["Shop by budget", "/budget"],
  ["Compare Puff Prices", "/cheapest"],
  ["Map", "/map"],
  ["Open late", "/open-late"],
  ["Free alerts", "/alerts"],
  ["Check a shelf price", "/illinois-cannabis-tax-calculator"],
  ["Is this a good price?", "/good-price"],
  ["One stop", "/one-stop"],
  ["Find this product", "/find-product"],
  ["Law updates", "/law-updates"],
  ["How we rank", "/how-we-rank"],
];

/** Site header. Rendered once, in the root layout. */
export function GoldHeader() {
  return (
    <header className="g-head">
      <div className="g-wrap g-head-in">
        <Link href="/" className="g-logo" aria-label="PuffPrice home">
          <PrerollLockup />
        </Link>
        <nav className="g-head-nav" aria-label="Main">
          <Link className="g-hl" href="/deals">Deals</Link>
          <Link className="g-hl g-hl-pp" href="/puff-price">Puff Price</Link>
          <Link className="g-hl" href="/map">Map</Link>
          <Link className="g-hl" href="/alerts">Alerts</Link>
          <CityChip />
          <details className="g-menu">
            <summary aria-label="Menu">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M4 8h16M4 16h16" />
              </svg>
            </summary>
            <div className="g-menu-panel">
              {MENU.map(([label, href]) => (
                <Link key={href} href={href}>{label}</Link>
              ))}
            </div>
          </details>
        </nav>
      </div>
    </header>
  );
}

const FOOT_LINKS: [string, string][] = [
  ["All deals", "/deals"],
  ["Towns", "/dispensaries"],
  ["Map", "/map"],
  ["Free alerts", "/alerts"],
  ["How we rank", "/how-we-rank"],
  ["Puff Price", "/puff-price"],
  ["One stop", "/one-stop"],
  ["Find this product", "/find-product"],
  ["Check a shelf price", "/illinois-cannabis-tax-calculator"],
  ["Price Check", "/price-check"],
  ["Sale days", "/sale-days"],
  ["My savings", "/savings"],
  ["Law updates", "/law-updates"],
  ["For dispensaries", "/for-dispensaries"],
  ["About", "/about"],
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
];

/** Site footer. Rendered once, in the root layout. */
export function GoldFooter() {
  return (
    <footer className="g-foot">
      <div className="g-wrap g-foot-in">
        <Link href="/" className="g-logo" aria-label="PuffPrice home">
          <PrerollLockup />
        </Link>
        <nav className="g-foot-links" aria-label="Footer">
          {FOOT_LINKS.map(([label, href]) => (
            <Link key={href} href={href}>{label}</Link>
          ))}
        </nav>
        <div className="g-foot-line">
          <span className="g-foot-sign">
            {/* The star divider (Dec 30, 2026 art build): the wink was a second face on every page. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- tiny decorative mark */}
            <img className="g-foot-star" src="/brand/mascot/icons/divider.webp" alt="" aria-hidden="true" width={40} height={28} loading="lazy" decoding="async" />
            Independent. Nobody pays us to rank. 21+.
          </span>
          <span>Central Illinois · checked daily</span>
        </div>
      </div>
      <Leaf tone="ghost" className="g-alert-leaf" />
    </footer>
  );
}
