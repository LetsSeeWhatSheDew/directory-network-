"use client";

// "Find this product" (Dec 30, 2026; GPT-1's pick, all four agreed). Search a
// product you already buy; every store near you whose menu lists the same
// brand, name and size, lowest Puff Price first, with the store's own menu link.
// Nothing typed leaves the browser; a search only goes into a link the shopper
// chooses to send. Uses are counted as puff_check from find_product_<size>.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { FINDER_LABEL, FINDER_REFS, searchFinder, type FinderData, type FinderRef } from "../../lib/productFinder";
import { readLabel } from "../../lib/oneStop";
import { savedTownIn } from "../../lib/savedTown";
import { track } from "../../lib/track";
import { brand } from "../../lib/brand";
import ShareLink from "../components/ShareLink";

const money = (n: number) => `$${n.toFixed(2)}`;
const PAGE = 8;

const CSS = `
.fpt{border:1px solid rgba(16,32,26,.14);border-radius:20px;background:#FFFAF0;padding:18px;display:flex;flex-direction:column;gap:14px}
.fpt label{display:flex;flex-direction:column;gap:6px;font-size:.85rem;font-weight:700;color:#10291C}
.fpt input[type=search]{min-height:50px;border:1.5px solid rgba(16,32,26,.3);border-radius:12px;padding:0 14px;font:inherit;font-size:1.1rem;background:#fff;color:#10291C}
.fpt select{min-height:46px;border:1.5px solid rgba(16,32,26,.25);border-radius:12px;padding:0 12px;font:inherit;font-size:1.05rem;background:#fff;color:#10291C;max-width:14rem}
.fpt-k{font-size:.85rem;font-weight:700;color:#10291C;margin:0 0 6px}
.fpt-sizes{display:flex;flex-wrap:wrap;gap:8px}
.fpt-size{min-height:42px;padding:0 14px;border-radius:999px;border:1.5px solid rgba(16,32,26,.25);background:#fff;font:inherit;font-weight:700;color:#10291C;cursor:pointer}
.fpt-size[aria-pressed=true]{background:#10291C;color:#F6DC8F;border-color:#10291C}
.fpt-cover{font-size:.84rem;color:#1F4A33;margin:0;line-height:1.45}
.fpt-res{border-top:1px solid var(--pp-border);padding-top:14px;display:flex;flex-direction:column;gap:12px}
.fpt-h{font-size:1.05rem;font-weight:800;color:#10291C;margin:0}
.fpt-small{font-size:.84rem;color:var(--pp-muted);line-height:1.5;margin:0}
.fpt-card{border:1px solid rgba(16,32,26,.14);border-radius:16px;background:#fff;padding:14px;display:flex;flex-direction:column;gap:8px}
.fpt-brand{font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#1F4A33}
.fpt-name{font-size:1.05rem;font-weight:800;color:#10291C;line-height:1.25;margin:0}
.fpt-meta{font-size:.84rem;color:var(--pp-muted);margin:0}
.fpt-gap{display:inline-block;background:#F6DC8F;color:#10291C;font-weight:800;border-radius:999px;padding:2px 10px;font-size:.84rem}
.fpt-rows{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.fpt-rows li{display:grid;grid-template-columns:1fr auto;gap:2px 12px;padding:9px 0;border-top:1px dashed rgba(16,32,26,.18)}
.fpt-rows li:first-child{border-top:0}
.fpt-store{font-weight:700;color:#10291C;text-underline-offset:3px}
.fpt-where{font-size:.8rem;color:var(--pp-muted)}
.fpt-price{text-align:right;font-variant-numeric:tabular-nums}
.fpt-price b{font-size:1.15rem;color:#10291C}
.fpt-price small{display:block;font-size:.78rem;color:var(--pp-muted)}
.fpt-line{display:block}
@media (max-width:480px){.fpt-price small{max-width:8.5rem;margin-left:auto}}
.fpt-order{grid-column:1/-1;font-size:.86rem;font-weight:700;color:#1F4A33;text-underline-offset:3px}
.fpt-more{align-self:flex-start;min-height:42px;padding:0 16px;border-radius:999px;border:1.5px solid #10291C;background:#fff;font:inherit;font-weight:700;color:#10291C;cursor:pointer}
`;

export default function FindProductTool({ data }: { data: FinderData }) {
  const [q, setQ] = useState("");
  const [ref, setRef] = useState<FinderRef | null>(null);
  const [slug, setSlug] = useState<string>(data.towns.find((t) => t.slug === "peoria")?.slug || data.towns[0]?.slug || "");
  const [shown, setShown] = useState(PAGE);
  const touched = useRef(false);

  useEffect(() => {
    // A shared link opens on its search; otherwise the saved town.
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get("town");
    const s = sp.get("size");
    const fromLink = t ? data.towns.find((x) => x.slug === t) : null;
    const saved = savedTownIn(data.towns.map((x) => x.name));
    const hit = fromLink || (saved ? data.towns.find((x) => x.name === saved) : null);
    /* eslint-disable react-hooks/set-state-in-effect -- read once from the link or the saved town */
    if (hit) setSlug(hit.slug);
    if (sp.get("q")) setQ(sp.get("q")!.slice(0, 60));
    if (s && (FINDER_REFS as string[]).includes(s)) setRef(s as FinderRef);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [data.towns]);

  const town = data.towns.find((t) => t.slug === slug) || data.towns[0];
  const hits = useMemo(() => (town ? searchFinder(data, q, ref, town.slug) : []), [data, q, ref, town]);
  const searching = q.trim().length > 0;
  const useKey = `${ref ?? "any"}|${town?.slug ?? ""}|${searching ? "q" : ""}`;
  useEffect(() => {
    if (touched.current && town) track("puff_check", { city: town.name, meta: { from: `find_product_${ref ?? "any"}` } });
  }, [useKey]); // eslint-disable-line react-hooks/exhaustive-deps -- count a use when size, town or searching changes, never the words

  // No store menus at all = the read failed or none is under 36 hours old; never word that as a finding
  // about the menus (GPT-2, Dec 30). Menus read but no product on two of them is the real "nothing to compare".
  if (!data.stores.length)
    return <p className="gp-note">We don&apos;t have store menus read in the last 36 hours to compare right now. Check back in a few hours.</p>;
  if (!town || !data.products.length)
    return <p className="gp-note">No two store menus we read in the last 36 hours list the same product right now, so there&apos;s nothing to compare yet.</p>;

  const read = town.near.length;
  const shareUrl = `${brand.url}/find-product?${new URLSearchParams({ town: town.slug, ...(searching ? { q: q.trim() } : {}), ...(ref ? { size: ref } : {}) }).toString()}`;
  const list = hits.slice(0, shown);

  return (
    <div className="fpt">
      <style>{CSS}</style>
      <label>
        Brand or product
        <input
          type="search"
          value={q}
          placeholder="e.g. Wana, Cookies, Black Velvet"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={60}
          onChange={(e) => {
            touched.current = true;
            setQ(e.target.value);
            setShown(PAGE);
          }}
        />
      </label>
      <div>
        <p className="fpt-k" id="fpt-size">Size</p>
        <div className="fpt-sizes" role="group" aria-labelledby="fpt-size">
          <button type="button" className="fpt-size" aria-pressed={ref === null} onClick={() => { touched.current = true; setRef(null); setShown(PAGE); }}>Any</button>
          {FINDER_REFS.map((r) => (
            <button key={r} type="button" className="fpt-size" aria-pressed={ref === r} onClick={() => { touched.current = true; setRef(r); setShown(PAGE); }}>
              {FINDER_LABEL[r]}
            </button>
          ))}
        </div>
      </div>
      <label>
        Near
        <select value={town.slug} onChange={(e) => { touched.current = true; setSlug(e.target.value); setShown(PAGE); }}>
          {data.towns.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
        </select>
      </label>
      <p className="fpt-cover">
        {town.allStores >= read && town.allStores > 0
          ? `We read the online menus of ${read} of the ${town.allStores} stores within 15 miles of ${town.name}.`
          : `We read the online menus of ${read} store${read === 1 ? "" : "s"} within 15 miles of ${town.name}.`}
      </p>

      <div className="fpt-res" aria-live="polite">
        {searching ? (
          <p className="fpt-h">
            {hits.length ? `${hits.length} product${hits.length === 1 ? "" : "s"} near ${town.name} ${hits.length === 1 ? "matches" : "match"} “${q.trim()}”` : `Nothing near ${town.name} matches “${q.trim()}”`}
          </p>
        ) : (
          <>
            <p className="fpt-h">Same menu-listed product, different prices near {town.name}</p>
            <p className="fpt-small">The biggest shelf-price differences on the menus we read. Search above for yours.</p>
          </>
        )}
        {searching && !hits.length ? (
          <p className="fpt-small">
            Try just the brand, a shorter name, another size or another town. We compare menu listings for eighths, 1g carts and 100mg gummies, and a
            product shows once two of the menus we read list it.
          </p>
        ) : null}
        {list.map(({ product, listings, spread }) => {
          const lone = listings.length === 1;
          return (
            <article key={product.id} className="fpt-card" aria-label={`${product.brand} ${product.name}, ${FINDER_LABEL[product.ref]}`}>
              <div>
                {product.brand ? <div className="fpt-brand">{product.brand}</div> : null}
                <h3 className="fpt-name" data-keep-font="">{product.name} <span className="fpt-where">· {FINDER_LABEL[product.ref]}</span></h3>
              </div>
              <p className="fpt-meta">
                {lone
                  ? `Only this store near ${town.name} lists it on the menus we read${product.l.length > 1 ? `; ${product.l.length - 1} more ${product.l.length - 1 === 1 ? "menu lists" : "menus list"} it farther away` : ""}.`
                  : <>On {listings.length} menus near {town.name} · {spread > 0 ? <span className="fpt-gap">{money(spread)} apart on the shelf</span> : "the same shelf price at each"}</>}
              </p>
              <ul className="fpt-rows">
                {listings.map((x) => {
                  const s = data.stores[x.s];
                  const when = readLabel(s.readAt);
                  return (
                    <li key={x.s}>
                      <span>
                        <Link className="fpt-store" href={`/dispensary/${s.slug}`}>{s.name}</Link>
                        <span className="fpt-where fpt-line">{[s.name.toLowerCase().includes(s.city.toLowerCase()) ? "" : s.city, when ? `read ${when}` : ""].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="fpt-price">
                        {x.otd != null ? <b>{money(x.otd)}</b> : <b>{money(x.p)}</b>}
                        <small>
                          {x.otd != null ? `${brand.otd.name} · shelf ${money(x.p)}` : "shelf price, before tax"}
                          {x.sale ? ` · their menu says sale, reg. ${money(x.r)}` : ""}
                          {x.noThc ? " · THC not listed" : ""}
                        </small>
                      </span>
                      {x.href ? (
                        <a
                          className="fpt-order"
                          href={x.href}
                          target="_blank"
                          rel="nofollow noopener"
                          data-track="order_tap"
                          data-track-slug={s.slug}
                          data-track-from={`find_product_${product.ref}`}
                          title={`Opens ${s.name}'s own menu. You order and pay the store; look for ${product.name}.`}
                        >
                          Order on their menu ↗
                        </a>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </article>
          );
        })}
        {hits.length > shown ? (
          <button type="button" className="fpt-more" onClick={() => setShown((n) => n + PAGE)}>
            Show {Math.min(PAGE, hits.length - shown)} more
          </button>
        ) : null}
        {hits.length ? (
          <ShareLink
            url={shareUrl}
            title="Find this product on PuffPrice"
            text={searching ? `Where “${q.trim()}” is listed near ${town.name}, tax in:` : `Same menu-listed product, different prices near ${town.name}:`}
            label="Send this to a friend"
            from="find_product"
            city={town.name}
            className="fpt-more"
          />
        ) : null}
        <p className="fpt-small">
          Same brand, name and size by the menus&apos; own product records, not the maker&apos;s codes: check the label at the counter. &ldquo;Order on
          their menu&rdquo; opens the store&apos;s own menu, not always this product&apos;s page, so search its name there. A menu listing isn&apos;t a
          promise it&apos;s on the shelf; the counter always has the final word.
        </p>
      </div>
    </div>
  );
}
