// Read-only: which brands sit on the most Central Illinois shelves.
// For each store, takes its newest good menu snapshot from the last WINDOW_DAYS
// and counts, per brand: stores carrying it, menu items, items on sale.
// Also counts live deals whose title names the brand. Writes nothing.
// Run: NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/brand-tally.mjs

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const WINDOW_DAYS = Number(process.env.BRAND_WINDOW_DAYS || 21);
if (!URL_ || !KEY) { console.log("(no service key: skipping brand tally)"); process.exit(0); }

const H = { apikey: KEY, Authorization: `Bearer ${KEY}` };
const get = async (path) => {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { headers: H, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${r.status} ${path.split("?")[0]}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
};

const tidy = (b) => {
  const s = String(b || "").trim().replace(/\s+/g, " ");
  if (!s) return null;
  return s.toLowerCase().replace(/(^|[\s-])([a-z])/g, (m, p, c) => p + c.toUpperCase());
};

console.log(`\n## Brands on Central IL shelves (newest menu per store, last ${WINDOW_DAYS} days)`);

const since = new Date(Date.now() - WINDOW_DAYS * 864e5).toISOString();
const snaps = await get(`menu_snapshots?select=id,dispensary_id,scraped_at&status=eq.ok&scraped_at=gte.${encodeURIComponent(since)}&order=scraped_at.desc&limit=2000`);
const newest = new Map();
for (const s of snaps) if (s.dispensary_id && !newest.has(s.dispensary_id)) newest.set(s.dispensary_id, s);
if (!newest.size) { console.log("no menu snapshots in window"); process.exit(0); }

const listings = await get(`master_listings?select=id,name,city&project_tag=eq.green&id=in.(${[...newest.keys()].join(",")})`);
const nameOf = new Map(listings.map((l) => [l.id, `${l.name} (${l.city})`]));
console.log(`stores with a menu read: ${newest.size}`);
for (const [id, s] of newest) console.log(`  ${nameOf.get(id) || id}: read ${s.scraped_at.slice(0, 10)}`);

const rows = [];
const base = `menu_items?select=dispensary_id,raw_brand,is_on_sale&dispensary_id=in.(${[...newest.keys()].join(",")})&snapshot_id=in.(${[...newest.values()].map((s) => s.id).join(",")})`;
for (let off = 0; off < 60000; off += 1000) {
  const page = await get(`${base}&order=snapshot_id.asc&limit=1000&offset=${off}`);
  rows.push(...page);
  if (page.length < 1000) break;
}
console.log(`menu items read: ${rows.length}`);

const by = new Map();
for (const r of rows) {
  const b = tidy(r.raw_brand);
  if (!b) continue;
  const e = by.get(b) || { stores: new Set(), items: 0, onSale: 0 };
  e.stores.add(r.dispensary_id); e.items++; if (r.is_on_sale) e.onSale++;
  by.set(b, e);
}

let dealTitles = [];
try {
  const d = await get("active_deals_with_listings?select=title,slug,listing_slug&limit=3000");
  dealTitles = d.map((x) => String(x.title || "").toLowerCase());
} catch (e) { console.log(`(deal titles unavailable: ${e.message})`); }

const top = [...by.entries()].sort((a, b) => b[1].stores.size - a[1].stores.size || b[1].items - a[1].items).slice(0, 30);
console.log("\nbrand | stores | menu items | on sale | live deals naming it");
for (const [b, e] of top) {
  const k = b.toLowerCase();
  const deals = k.length >= 4 ? dealTitles.filter((t) => t.includes(k)).length : "-";
  console.log(`${b} | ${e.stores.size} | ${e.items} | ${e.onSale} | ${deals}`);
}
console.log(`\nbrands seen: ${by.size}`);
