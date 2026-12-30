import Link from "next/link";
import type { ReactNode } from "react";
import { CategoryArt, Grain, Leaf } from "./Art";
import {
  amountOf,
  productOf,
  storeName,
  storeHref,
  directionsHref,
  milesTo,
  milesLabel,
  cleanDealTitle,
  dealLineParts,
  type Origin,
} from "../../../lib/exhale";
import { effectiveCategory } from "../../../lib/inferCategory";
import { storeBrand } from "../../../lib/storeLogos";
import type { CSSProperties } from "react";
import { ctTime, ctDay } from "../../../lib/home/goldData";
import { DealGuySeal, Spot, CastPortrait, type SpotName, type CastName } from "./Mascot";
import { otdParts, parsePrice } from "../../../lib/otd";
import { brand } from "../../../lib/brand";
import StarStore from "./StarStore";
import { OtdTag } from "./PuffTag";

// Shared Gold Leaf building blocks: every page composes these, so a deal
// looks the same on the home page, a town page and a store page.

export type KitDeal = {
  deal_id?: string;
  id?: string;
  deal_title?: string | null;
  title?: string | null;
  deal_description?: string | null;
  description?: string | null;
  category?: string | null;
  discount_type?: string | null;
  discount_value?: number | null;
  discount_unit?: string | null;
  listing_slug?: string | null;
  slug?: string | null;
  verified_at?: string | null;
  name?: string | null;
  city?: string | null;
  lat?: number | null;
  lng?: number | null;
  drive_thru?: boolean | null;
  /** 'store_submitted' = posted by the store and approved by PuffPrice. */
  source?: string | null;
  /** First seen in the last 24 hours (lib/newDeals.ts). */
  is_new?: boolean;
  /** The card's money label from lib/dealMoneyHome (homepage); other pages fall back to ShelfLine. */
  money?: { kind: string; lines: string[]; puffPrice?: number | null; shelfPrice?: number | null };
};

export function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
export function Check() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="m7.5 12.5 3 3 6-6.5" />
    </svg>
  );
}

/** Picture for a deal: the inferred category, with vape words winning
 *  ("live resin all-in-one" is a vape, not a concentrate). */
export function artCategory(d: KitDeal): string | null {
  const t = `${d.deal_title || d.title || ""} ${d.deal_description || d.description || ""}`;
  if (/\b(vapes?|all[- ]in[- ]ones?|aio|carts?|cartridges?|disposables?|pods?|510)\b/i.test(t)) return "vapes";
  if (/\b(gumm(y|ies)|chocolates?|chews?|edibles?|mints?|drinks?|seltzers?|beverages?|tinctures?|cookies? bites?|mg\b)/i.test(t)) return "edibles";
  if (/\b(rosin|resin|badder|budder|sugar|diamonds?|sauce|wax|shatter|crumble|concentrates?|dabs?|hash)\b/i.test(t)) return "concentrate";
  if (/\b(pre[- ]?rolls?|joints?|blunts?|flower|eighths?|3\.5g|7g|14g|28g|ounces?|oz|quarters?|smalls|popcorn|shake|buds?)\b/i.test(t)) return "flower";
  return effectiveCategory(d);
}

/** The store's colour and a faint watermark of its logo, so the card reads as
 *  that store's own coupon (Nov 29). Nothing when we have no logo. */
function brandOf(deal: KitDeal) {
  const b = storeBrand(deal.slug || deal.listing_slug);
  return b ? { b, style: { "--brand": b.color, "--brand-mark": `url(${b.mark})` } as CSSProperties } : null;
}
function Watermark() {
  return <span className="g-wm" aria-hidden="true" />;
}
/** The store's logo as a small one-colour mark beside its name. Only shows
 *  in the "mark" card style (lib/brand.ts storeCardStyle; CSS hides it otherwise). */
function StoreMark() {
  return <span className="g-smark" aria-hidden="true" />;
}

/** The Out-the-Door Price tag (Dec 27, 2026): PuffPrice's signature for
 *  any tax-in number. Two parts, like a ticket stub: the feature's name on
 *  the left, the number and a short note on the right. One look everywhere
 *  (cards, deal lines, the deal page, the price board, /out-the-door).
 *  tone "cream" on cream paper, "forest" on green. */
// The tag itself lives in ./PuffTag so client tools (budget, calculators) use the same one.
export { OtdTag };

/** A percent deal with no real total: send the shopper to its deal page's
 *  calculator (Dec 29, 2026, "Check your Puff Price"). asLink=false inside a
 *  link that already goes to the deal. */
export function PuffCheck({ deal, asLink = true, className = "" }: { deal: KitDeal; asLink?: boolean; className?: string }) {
  if (otdParts({ ...deal, deal_title: deal.deal_title || deal.title })) return null;
  if (amountOf(deal)?.kind !== "percent") return null;
  const id = deal.deal_id || deal.id;
  if (!id) return null;
  const text = <>Check your {brand.otd.name} →</>;
  return asLink ? (
    <Link className={`g-pcheck ${className}`} href={`/deal/${id}#out-the-door`} data-track="puff_check" data-track-deal={String(id)}>{text}</Link>
  ) : (
    <span className={`g-pcheck ${className}`}>{text}</span>
  );
}

/** The store's own posted price, before tax, from the deal's own words (Dec 30, 2026 homepage round; Matthew:
 *  "a disservice that there's no dollar amount on any other cards"). Its own line, so it never reads as the
 *  tax-in Puff Price tag beside it. Multi-buys say the store's offer. Nothing for percent deals: no price posted. */
export function ShelfLine({ deal, className = "" }: { deal: KitDeal; className?: string }) {
  if (String(deal.discount_unit || "").toLowerCase() === "dollars" && deal.discount_type !== "fixed_price") return null; // "$10 off"
  const p = parsePrice(deal.deal_title || deal.title || "", deal.category);
  if (!p) return null;
  const amt = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
  return <p className={`g-shelf ${className}`}>{p.qty > 1 ? `${p.qty} for ${amt(p.price)}` : `Shelf price · ${amt(p.price)}`} · before tax</p>;
}

/** The card's money lines from Claude 2's dealMoney, in its words (Dec 30, 2026): the main line, then a second
 *  (SHELF PRICE under a PUFF PRICE). "Item prices vary" / "No single item price posted" sit quieter so a missing
 *  number reads as intentional. A sold-out special shows nothing. Without `money`, the deal's own words (ShelfLine). */
export function MoneyLines({ deal, className = "" }: { deal: KitDeal; className?: string }) {
  const m = deal.money;
  if (!m) return <ShelfLine deal={deal} className={className} />;
  if (m.kind === "sold_out" || !m.lines.length) return null;
  const quiet = m.kind === "varies" || m.kind === "none";
  return (
    <div className={`g-money ${quiet ? "g-money-quiet" : ""} ${className}`}>
      {m.lines.map((l, i) => (
        <p key={i} className={i === 0 ? "g-money-1" : "g-money-2"}>{l}</p>
      ))}
    </div>
  );
}

/** The ticket's big number when the deal has one honest dollar figure (GPT-1's design round, Dec 30, 2026):
 *  a Puff Price (exact item, tax known) or one shelf price. `rest` = the lines still to show under it. */
type BigMoney = { num: string; label: string; rest: string[] };
const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
export function bigMoney(deal: KitDeal): BigMoney | null {
  const m = deal.money;
  if (!m) return null;
  if (m.kind === "puff" && m.puffPrice != null && m.puffPrice > 0) return { num: usd(m.puffPrice), label: "Puff Price · tax in", rest: m.lines.slice(1) };
  if (m.kind === "shelf" && m.shelfPrice != null && m.shelfPrice > 0) return { num: usd(m.shelfPrice), label: "Shelf price · before tax", rest: [] };
  // Several items at one price ("Two listed eighths: $30 each"): the each-price leads, the count stays under it.
  if (m.kind === "same_price" && m.puffPrice != null && m.puffPrice > 0) return { num: usd(m.puffPrice), label: "Puff Price each · tax in", rest: m.lines.slice(1) };
  if (m.kind === "same_price" && m.shelfPrice != null && m.shelfPrice > 0) {
    const count = (m.lines[m.lines.length - 1] || "").split(":")[0].trim();
    return { num: usd(m.shelfPrice), label: "Shelf price each · before tax", rest: count ? [count] : [] };
  }
  return null;
}

/** The tax tier a deal's own category names, or null when it doesn't (then nothing is prefilled). */
function tierOfDeal(deal: KitDeal): "flower" | "concentrate" | "edible" | null {
  const c = String(deal.category || "").toLowerCase().replace(/[^a-z]/g, "");
  if (c === "flower" || c === "preroll" || c === "prerolls") return "flower";
  if (c === "vape" || c === "vapes" || c === "concentrate" || c === "concentrates" || c === "cartridge" || c === "cartridges") return "concentrate";
  if (c === "edible" || c === "edibles" || c === "gummies") return "edible";
  return null;
}

/** GPT-1's design round (Dec 30, 2026): when the ticket knows the shelf price and the deal's category names its
 *  tax type, "Check your Puff Price" opens the homepage receipt already filled in (price, kind, the store's tax
 *  area), so the shopper never types what PuffPrice already knows. PuffReceipt reads the #pp= hash. */
function ReceiptLink({ deal, className = "" }: { deal: KitDeal; className?: string }) {
  const m = deal.money;
  const tier = tierOfDeal(deal);
  const shelf = m && (m.kind === "puff" || m.kind === "shelf" || m.kind === "same_price") ? m.shelfPrice : null;
  if (!tier || shelf == null || !(shelf > 0)) return null;
  const slug = deal.listing_slug || deal.slug || "";
  const href = `/#pp=${shelf}~${tier}~${encodeURIComponent(deal.city || "")}~${encodeURIComponent(slug)}`;
  return (
    <a className={`g-pcheck ${className}`} href={href} data-track="puff_check" data-track-deal={String(deal.deal_id || deal.id || "")} data-track-from="ticket_receipt">
      {hasPuff(deal) ? <>See every tax line →</> : <>Check your {brand.otd.name} →</>}
    </a>
  );
}

/** True when the money lines already carry a Puff Price, so the card doesn't show a second one. */
const hasPuff = (deal: KitDeal) => !!deal.money?.lines.some((l) => /PUFF PRICE/.test(l));

/** A deal's Puff Price as a tag (lib/otd otdParts). Nothing when we'd have to guess. */
export function OtdNote({ deal, className = "", tone = "cream" }: { deal: KitDeal; className?: string; tone?: "cream" | "forest" }) {
  const p = otdParts({ ...deal, deal_title: deal.deal_title || deal.title });
  if (!p) return null;
  const title = p.item ? `Cheapest item we read on the store's menu: ${p.item}, deal and Illinois and ${p.city} tax in` : p.kind === "menu" ? `The deal applied to the price on the store's own menu, Illinois and ${p.city} tax in` : `What you pay at the register in ${p.city}, Illinois and local tax in`;
  return <OtdTag value={p.value} note={p.note} tone={tone} className={`g-otd ${className}`} title={title} />;
}

function seenLine(d: KitDeal): string {
  const day = ctDay(d.verified_at);
  const t = ctTime(d.verified_at);
  const store = storeName(d);
  if (d.source === "store_submitted") return `Posted by ${store} and shown on its own site.`;
  if (!day || !t) return `Seen on ${store}'s own site.`;
  return `Seen on ${store}'s own site ${day} at ${t}.`;
}

/** The wink seal means one thing: we read this deal on the store's own site
 *  today (Central Illinois date). No seal on anything older (Dec 27, 2026). */
export function checkedToday(d: KitDeal): boolean {
  return d.source !== "store_submitted" && ctDay(d.verified_at) === "today";
}

export function HeroTicket({ deal, miles, scope, label, status, seal = true }: { deal: KitDeal; miles: number | null; scope: "near" | "widened" | "region"; label?: string; status?: { isOpen: boolean; label: string } | null; seal?: boolean }) {
  // Bundles and set prices ("2 for $60") have no savings figure: the ticket
  // then leads with the deal's own words instead of a number.
  const a = amountOf({ ...deal, deal_title: deal.deal_title || deal.title });
  const cat = artCategory(deal);
  const ml = milesLabel(miles);
  const isPct = a?.kind === "percent";
  const words = cleanDealTitle(deal.deal_title || deal.title) || "Deal";
  const br = brandOf(deal);
  const big = bigMoney(deal);
  return (
    <div>
      <div className="g-ticket-wrap">
      {seal && checkedToday(deal) && <DealGuySeal />}
      <article className={`g-ticket${br ? " g-branded" : ""}`} style={br?.style} aria-label={big ? `Top pick: ${productOf(deal)}, ${big.num} ${big.label} at ${storeName(deal)}` : a ? `Top pick: ${a.big} off ${productOf(deal)} at ${storeName(deal)}` : `Top pick: ${words} at ${storeName(deal)}`}>
        <div className="g-ticket-top">
          {br && <Watermark />}
          <div className="g-ticket-label">
            <span>{label || (scope === "region" ? "Today's top pick · Central IL" : scope === "widened" ? "Closest big one" : "Today's top pick near you")}</span>
            <span>{deal.city}</span>
          </div>
          {big ? (
            <div className="g-save g-display g-save-money">
              <span className="g-num">{big.num}</span>
              <span className="g-off">{big.label}</span>
            </div>
          ) : a ? (
            <div className="g-save g-display">
              {a.upTo && <span className="g-off" style={{ display: "block", marginLeft: 0, fontSize: 20 }}>up to</span>}
              <span className="g-num">{isPct ? a.big.replace("%", "") : a.big}</span>
              <span className="g-off">{isPct ? "% off" : "off"}</span>
            </div>
          ) : (
            <div className="g-save g-display g-save-words">{words}</div>
          )}
          <div className="g-ticket-art">
            <CategoryArt category={cat} />
          </div>
          {(a || big) && <p className="g-product">{productOf(deal)}{big && a ? ` · ${a.upTo ? "up to " : ""}${a.big} off` : ""}</p>}
          {big ? big.rest.map((l) => <p key={l} className="g-money-2 g-shelf-hero g-money-rest">{l}</p>) : <MoneyLines deal={deal} className="g-shelf-hero" />}
          {!hasPuff(deal) && <OtdNote deal={deal} className="g-otd-hero" />}
          {big && tierOfDeal(deal) ? <ReceiptLink deal={deal} className="g-pcheck-hero" /> : <PuffCheck deal={deal} className="g-pcheck-hero" />}
        </div>
        <div className="g-tear" aria-hidden="true" />
        <div className="g-ticket-bot">
          <div className="g-store">
            <div>
              <Link href={storeHref(deal)} className="g-store-name">{br && <StoreMark />}{storeName(deal)}</Link>
              <div className="g-meta">
                {status ? (
                  <span className={status.isOpen ? "g-open" : "g-closed"}>
                    <span className={`g-dot${status.isOpen ? "" : " closed"}`} />
                    {status.label}
                  </span>
                ) : (
                  <span>{deal.city}, IL</span>
                )}
                {deal.drive_thru ? <span>Drive-thru</span> : null}
              </div>
            </div>
            {ml && (
              <div className="g-miles">
                {ml.replace(" mi", "")}
                <small>{ml.startsWith("under") ? "" : parseFloat(ml) === 1 ? "mile" : "miles"}</small>
              </div>
            )}
          </div>
          <a className="g-btn" href={directionsHref(deal)} target="_blank" rel="noopener noreferrer" data-track="directions_tap" data-track-slug={deal.slug || deal.listing_slug || undefined} data-track-deal={deal.deal_id || deal.id || undefined} data-track-from="best_ticket">
            Take me there <Arrow />
          </a>
        </div>
      </article>
      </div>
      <p className="g-proof">
        <Check />
        <span>{seenLine(deal)}</span>
      </p>
    </div>
  );
}

export function MiniTicket({ deal, origin }: { deal: KitDeal; origin: Origin | null }) {
  const a = amountOf(deal);
  const big = bigMoney(deal);
  if (!a && !big) return null;
  const ml = milesLabel(milesTo(deal, origin));
  const isPct = a?.kind === "percent";
  const br = brandOf(deal);
  return (
    <Link className={`g-mini${br ? " g-branded" : ""}`} style={br?.style} href={storeHref(deal)} data-track="deal_tap" data-track-slug={deal.slug || deal.listing_slug || undefined} data-track-deal={deal.deal_id || deal.id || undefined} data-track-from="mini_ticket">
      {br && <Watermark />}
      <div className="g-mini-top">
        {big ? (
          <div className="g-mini-save g-mini-money g-display">
            {big.num}
            <small>{big.label.split(" · ").map((x) => <span key={x}>{x}</span>)}</small>
          </div>
        ) : a ? (
          <div className="g-mini-save g-display">
            {isPct ? a.big.replace("%", "") : a.big}
            <small>{isPct ? "%" : "off"}</small>
          </div>
        ) : null}
        <CategoryArt category={artCategory(deal)} className="g-mini-art" />
      </div>
      <div className="g-mini-prod">{productOf(deal)}{big && a ? ` · ${a.big} off` : ""}</div>
      {big ? big.rest.map((l) => <p key={l} className="g-money-2 g-shelf-mini g-money-rest">{l}</p>) : <MoneyLines deal={deal} className="g-shelf-mini" />}
      {!hasPuff(deal) && <OtdNote deal={deal} className="g-otd-mini" tone="forest" />}
      <div className="g-mini-store">
        <span>{br && <StoreMark />}{storeName(deal)}</span>
        <span>{ml || deal.city}</span>
      </div>
    </Link>
  );
}


/** Forest band that opens every page: eyebrow, big title, optional sub. */
export function Band({
  eyebrow,
  title,
  italic,
  sub,
  children,
  aside,
  leaf = true,
  spot,
  cast,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  italic?: ReactNode;
  sub?: ReactNode;
  children?: ReactNode;
  /** Right-hand column on wide screens (the deal coupon), like the homepage hero. Stacks below on a phone. */
  aside?: ReactNode;
  leaf?: boolean;
  /** A hand-inked spot icon in a cream medallion, top right (Dec 14). Replaces the big mark. */
  spot?: SpotName;
  /** One of the cast instead of a spot icon (Dec 27, 2026), for pages that are a character's job. */
  cast?: CastName;
}) {
  const copy = (
    <>
      {cast ? (
        <span className="g-band-art g-band-cast" aria-hidden="true">
          <CastPortrait who={cast} size={92} eager />
        </span>
      ) : spot && (
        <span className="g-band-art g-band-spot" aria-hidden="true">
          <Spot name={spot} size={72} eager />
        </span>
      )}
      {eyebrow && <div className="g-eyebrow">{eyebrow}</div>}
      <h1 className="g-display">
        {title}
        {italic && <> <span className="g-italic g-gold-text">{italic}</span></>}
      </h1>
      {sub && <p className="g-band-sub">{sub}</p>}
      {children}
    </>
  );
  return (
    <section className={`g-root g-band${aside ? " g-band-split" : ""}${typeof title === "string" && title.length + String(italic || "").length > 26 ? " g-band-long" : ""}`}>
      <Grain />
      {leaf && !spot && <Leaf tone="gold" className="g-band-leaf" />}
      <div className="g-wrap g-band-in">
        {aside ? (
          <>
            <div className="g-band-copy">{copy}</div>
            <div className="g-band-aside">{aside}</div>
          </>
        ) : (
          copy
        )}
      </div>
    </section>
  );
}

/** The saving as a pill: "40% off", "$10 off", "$25", "2 for $100". No number, no pill. */
export function SavePill({ deal }: { deal: KitDeal }) {
  const { tag } = dealLineParts(deal);
  return tag ? <span className="g-pill">{tag}</span> : null;
}

/** One compact deal line: picture, what it is, the saving (said once, in the pill).
 *  art={false} drops the picture where every line is the same kind (a flower page). */
export function DealLine({ deal, href, art = true }: { deal: KitDeal; href?: string; art?: boolean }) {
  const title = cleanDealTitle(deal.deal_title || deal.title) || "Deal";
  const { tag, text } = dealLineParts(deal);
  const inner = (
    <>
      {art && <span className="g-line-art"><CategoryArt category={artCategory({ ...deal, deal_title: title })} /></span>}
      <span className="g-line-text">{deal.is_new && <span className="g-line-new">New</span>}{text || title}</span>
      {tag ? <span className="g-pill">{tag}</span> : <span aria-hidden="true" />}
      <OtdNote deal={{ ...deal, deal_title: title }} className="g-otd-line" />
      <PuffCheck deal={{ ...deal, deal_title: title }} asLink={!href} className="g-pcheck-line" />
    </>
  );
  // A percent deal with no total opens straight on its calculator.
  const priced = !!otdParts({ ...deal, deal_title: title });
  const to = href && !priced && amountOf(deal)?.kind === "percent" && href.startsWith("/deal/") ? `${href}#out-the-door` : href;
  return to ? (
    <Link className={`g-line${art ? "" : " g-line-noart"}`} href={to} data-track="deal_tap" data-track-slug={deal.slug || deal.listing_slug || undefined} data-track-deal={deal.deal_id || deal.id || undefined} data-track-from="deal_line">{inner}</Link>
  ) : (
    <div className={`g-line${art ? "" : " g-line-noart"}`}>{inner}</div>
  );
}

/** Deals grouped by store. Each store shows its best few; the rest fold away. */
export function StoreDeals({ deals, show = 3, cityParam, art = true }: { deals: KitDeal[]; show?: number; cityParam?: string; art?: boolean }) {
  const groups = new Map<string, KitDeal[]>();
  for (const d of deals) {
    const k = (d.slug || d.listing_slug || "") as string;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(d);
  }
  const ordered = [...groups.entries()].sort((a, b) => {
    const best = (xs: KitDeal[]) => Math.max(...xs.map((x) => amountOf(x)?.value || 0));
    return best(b[1]) - best(a[1]) || b[1].length - a[1].length;
  });
  return (
    <div className="g-groups">
      {ordered.map(([slug, list]) => {
        const sorted = [...list].sort((a, b) => (amountOf(b)?.value || 0) - (amountOf(a)?.value || 0));
        const top = sorted.slice(0, show);
        const rest = sorted.slice(show);
        const href = `/dispensary/${slug}${cityParam ? `?city=${encodeURIComponent(cityParam)}` : ""}`;
        const br = brandOf(list[0]);
        return (
          <div key={slug} className={`g-group${br ? " g-branded" : ""}`} style={br?.style}>
            <div className="g-group-head">
              <Link href={href} className="g-group-name">
                {br && (
                  // eslint-disable-next-line @next/next/no-img-element -- 2–5 KB square webp, already sized
                  <img className="g-group-logo" src={br.b.logo} alt="" width={30} height={30} loading="lazy" decoding="async" />
                )}
                {storeName(list[0])}
              </Link>
              <span className="g-group-n">{list.length} deal{list.length === 1 ? "" : "s"}</span>
              <StarStore slug={slug} name={storeName(list[0])} compact />
            </div>
            <div className="g-lines">
              {top.map((d) => (
                <DealLine key={String(d.deal_id || d.id)} deal={d} art={art} />
              ))}
            </div>
            {rest.length > 0 && (
              <details className="g-rest">
                <summary>{rest.length} more at {storeName(list[0])}</summary>
                <div className="g-lines">
                  {rest.slice(0, 10).map((d) => (
                    <DealLine key={String(d.deal_id || d.id)} deal={d} art={art} />
                  ))}
                </div>
                {rest.length > 10 && (
                  <Link href={href} className="g-rest-all">
                    All {list.length} deals at {storeName(list[0])} →
                  </Link>
                )}
              </details>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A store, the way a shopper needs it: open or not, today's hours, deals, go. */
export function StoreCard({
  slug,
  name,
  address,
  status,
  open,
  todayLabel,
  dealCount,
  noDeals = null,
  chips = [],
  directions,
  phone,
  logo,
  website,
  dealId,
  from,
  directionsLabel = "Directions",
  menuLabel = "Store menu",
  storeLink = true,
}: {
  slug: string;
  name: string;
  address?: string | null;
  status?: string | null;
  open?: boolean;
  todayLabel?: string | null;
  dealCount?: number;
  /** With no deals: "unread" = our reader couldn't check the store's site;
   *  "none" = it read the site and nothing was posted. Unset = no pill. */
  noDeals?: "unread" | "none" | null;
  chips?: string[];
  directions?: string | null;
  phone?: string | null;
  logo?: ReactNode;
  /** The store's own site (its menu). Renders a "Store menu" button. */
  website?: string | null;
  /** When the card sits on a deal page: tags every tap with the deal. */
  dealId?: string | null;
  /** data-track-from value for the tap events. */
  from?: string;
  directionsLabel?: string;
  menuLabel?: string;
  /** The "Store & deals" button; off where the name already links there. */
  storeLink?: boolean;
}) {
  const track = (event: string) => ({
    "data-track": event,
    "data-track-slug": slug,
    ...(dealId ? { "data-track-deal": dealId } : {}),
    ...(from ? { "data-track-from": from } : {}),
  });
  return (
    <div className="g-store-card">
      <div className="g-sc-top">
        {logo}
        <div style={{ minWidth: 0 }}>
          <Link href={`/dispensary/${slug}`} className="g-sc-name">{name}</Link>
          {address && <div className="g-sc-addr">{address}</div>}
        </div>
        {dealCount ? (
          <span className="g-pill">{dealCount} deal{dealCount === 1 ? "" : "s"}</span>
        ) : noDeals ? (
          <span className="g-pill g-pill-quiet" title={noDeals === "unread" ? "We couldn't read this store's site today, so we don't know its deals." : "We read this store's site today and it had no deals posted."}>
            {noDeals === "unread" ? "Couldn't check" : "No deals today"}
          </span>
        ) : null}
      </div>
      <div className="g-sc-meta">
        {status && (
          <span className={open ? "g-open" : "g-closed"}>
            <span className={`g-dot${open ? "" : " closed"}`} />
            {status}
          </span>
        )}
        {todayLabel && <span>Today {todayLabel}</span>}
        {chips.map((c) => (
          <span key={c} className="g-chip">{c}</span>
        ))}
      </div>
      <div className="g-sc-actions">
        {directions && (
          <a className="g-btn g-btn-sm" href={directions} target="_blank" rel="noopener noreferrer" {...track("directions_tap")}>
            {directionsLabel}
          </a>
        )}
        {storeLink && <Link className="g-btn g-btn-sm g-btn-line" href={`/dispensary/${slug}`}>Store &amp; deals</Link>}
        {phone && (
          <a className="g-btn g-btn-sm g-btn-line" href={`tel:${phone.replace(/[^\d+]/g, "")}`} {...track("call_tap")}>
            Call
          </a>
        )}
        {website && (
          <a className="g-btn g-btn-sm g-btn-line" href={website} target="_blank" rel="noopener noreferrer" {...track("website_tap")}>
            {menuLabel}
          </a>
        )}
      </div>
    </div>
  );
}

/** Questions as tap-to-open rows. */
export function Faq({ items, title = "Asked a lot" }: { items: { q: string; a: string }[]; title?: string }) {
  return (
    <div className="g-faq">
      <h2 className="g-display">{title}</h2>
      <div className="g-faq-list">
        {items.map((e) => (
          <details key={e.q} className="g-faq-item">
            <summary>{e.q}</summary>
            <p>{e.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
