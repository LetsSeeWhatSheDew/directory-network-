// lib/scraper/storeProducts.ts
// =============================================================================
// EVERY product on a store's menu, at EVERY size, in the menu's own words.
//
// Why (Matthew, Dec 30, 2026): "shouldnt we be saving EVERYTHING, so we have
// all of the information somoeone might want?" and "...isnt this important
// for what we're claiming we're abel to provide dispenserieas?". The menu
// reader kept one size of three product types (an eighth, a 1g cart, a 100mg
// gummy pack) and threw the rest away. This file turns each platform's own
// product record into one row per product per size, with what the menu says:
// brand, category, strain, size, THC/CBD, regular / sale / medical price, the
// sale's own name, stock, link, image, description.
//
// Rules, so nothing is invented:
//   * Every value is read from the store's own record. No size, price or
//     stock count is estimated; a field the record doesn't give is null.
//   * Sizes are parsed only from the menu's size text, or from the product
//     name when the menu gives no size (both are the store's words).
//   * price_sale is the price the menu shows for that size after the store's
//     own markdown; sale_note is the special's own name or terms when the
//     record gives them. Whether a sale needs a second item is left in
//     sale_note, never decided here.
//   * `raw` keeps the record's other small fields (ids, slugs, flags); the
//     full original answer is in the saved page copies (lib/scraper/pageReads.ts),
//     so nothing is lost by keeping `raw` small.
// The mappers are pure; saveStoreProducts is the one writer.
// =============================================================================

export type StoreProduct = {
  product_key: string;            // the store's product id | size (unique per store + platform)
  store_product_id: string | null;
  name: string;
  brand: string | null;
  category: string | null;
  subcategory: string | null;
  strain_type: string | null;
  size_text: string | null;       // as the menu writes it
  grams: number | null;
  mg_total: number | null;
  pack_count: number | null;
  thc_text: string | null;
  cbd_text: string | null;
  price_regular: number | null;
  price_sale: number | null;
  price_medical: number | null;
  sale_note: string | null;
  in_stock: boolean | null;
  qty: number | null;
  product_url: string | null;
  image_url: string | null;
  description: string | null;
  raw: Record<string, unknown> | null;
};

const RAW_MAX_BYTES = 1500;
const RAW_FIELD_MAX = 300;
const DESC_MAX = 1000;

const str = (x: unknown): string | null => {
  if (x == null) return null;
  const s = String(x).replace(/[\u2122\u00ae]/g, "").replace(/\s+/g, " ").trim();
  return s ? s : null;
};
const num = (x: unknown): number | null => {
  const n = typeof x === "string" ? Number(x.replace(/[$,\s]/g, "")) : typeof x === "number" ? x : NaN;
  return Number.isFinite(n) ? n : null;
};
const price = (x: unknown): number | null => {
  const n = num(x);
  return n != null && n > 0 && n < 100_000 ? Math.round(n * 100) / 100 : null;
};
const saleBelow = (sale: unknown, regular: number | null): number | null => {
  const s = price(sale);
  return s != null && regular != null && s < regular ? s : null;
};
const desc = (x: unknown) => {
  const s = typeof x === "string" ? x.replace(/\r/g, "").trim() : "";
  return s ? s.slice(0, DESC_MAX) : null;
};
const firstUrl = (...xs: unknown[]): string | null => {
  for (const x of xs) {
    const v = Array.isArray(x) ? x[0] : x;
    const u = typeof v === "string" ? v : v && typeof v === "object" && typeof (v as { url?: unknown }).url === "string" ? (v as { url: string }).url : null;
    if (u && /^https?:\/\//i.test(u)) return u;
  }
  return null;
};

/** The record's other small fields; big values (lab arrays, photo lists) are left to the page copies. */
export function compactRaw(rec: unknown, mapped: string[] = []): Record<string, unknown> | null {
  if (!rec || typeof rec !== "object") return null;
  const skip = new Set(mapped);
  const out: Array<[string, unknown, number]> = [];
  let dropped = 0;
  for (const [k, v] of Object.entries(rec as Record<string, unknown>)) {
    if (skip.has(k) || v == null || v === "" || (Array.isArray(v) && !v.length)) continue;
    if (typeof v === "object" && !Array.isArray(v) && !Object.keys(v as object).length) continue;
    const len = JSON.stringify(v).length;
    if (len > RAW_FIELD_MAX) { dropped++; continue; }
    out.push([k, v, len + k.length + 4]);
  }
  out.sort((a, b) => a[2] - b[2]);
  const res: Record<string, unknown> = {};
  let total = 2;
  for (const [k, v, n] of out) {
    if (total + n > RAW_MAX_BYTES) { dropped++; continue; }
    res[k] = v;
    total += n;
  }
  if (dropped) res._left_to_page_copy = dropped;
  return Object.keys(res).length ? res : null;
}

/** Grams / milligrams / pack count from the menu's own size words ("3.5g", "1/8oz", "100mg", "5pk"). */
export function sizeFrom(text: string | null | undefined): { grams: number | null; mg: number | null; pack: number | null } {
  const t = String(text || "").toLowerCase();
  let grams: number | null = null;
  let mg: number | null = null;
  let pack: number | null = null;
  const oz = t.match(/(?:^|[^\d.])(1\/8|1\/4|1\/2|1|2|4)\s?(?:oz|ounces?)\b/);
  const OZ: Record<string, number> = { "1/8": 3.5, "1/4": 7, "1/2": 14, "1": 28, "2": 56, "4": 112 };
  if (oz) grams = OZ[oz[1]];
  // A number is required ("LFG" is a name, not grams).
  const g = t.match(/(?:^|[^\d.])(\d{1,3}(?:\.\d{1,3})?|\.\d{1,3})\s?(?:g|grams?|gr)\b/);
  if (grams == null && g && Number(g[1]) > 0) grams = Number(g[1]);
  const m = t.match(/(?:^|[^\d.])(\d{1,5}(?:\.\d{1,2})?)\s?mg\b/);
  if (m) mg = Number(m[1]);
  const p = t.match(/\b(\d{1,3})\s?(?:pk|pack|ct|count|pc|pcs|pieces?)\b/) || t.match(/\b(?:pack|box)\s+of\s+(\d{1,3})\b/);
  if (p) pack = Number(p[1]);
  return { grams, mg, pack };
}

function finish(p: Omit<StoreProduct, "grams" | "mg_total" | "pack_count"> & Partial<Pick<StoreProduct, "grams" | "mg_total" | "pack_count">>): StoreProduct {
  const fromSize = sizeFrom(p.size_text);
  const fromName = sizeFrom(p.name);
  const has = (s: { grams: number | null; mg: number | null }) => s.grams != null || s.mg != null;
  const s = has(fromSize) ? fromSize : fromName;
  return {
    ...p,
    grams: p.grams ?? s.grams,
    mg_total: p.mg_total ?? s.mg,
    pack_count: p.pack_count ?? (fromSize.pack ?? fromName.pack),
  } as StoreProduct;
}

const potency = (x: unknown): string | null => {
  if (!x || typeof x !== "object") return null;
  const o = x as { unit?: unknown; range?: unknown; value?: unknown; unitAbbr?: unknown };
  const vals = (Array.isArray(o.range) ? o.range : Array.isArray(o.value) ? o.value : []).map(num).filter((n): n is number => n != null && n > 0);
  if (!vals.length) return null;
  const unit = String(o.unitAbbr ?? o.unit ?? "").toUpperCase();
  const u = /PERCENT|%/.test(unit) ? "%" : /MILLIGRAM|MG/.test(unit) ? "mg" : unit ? ` ${unit.toLowerCase()}` : "";
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  return lo === hi ? `${hi}${u}` : `${lo}-${hi}${u}`;
};

// ---- Dutchie -----------------------------------------------------------------
export function dutchieProducts(p: Record<string, unknown>): StoreProduct[] {
  if (p.medicalOnly) return [];
  const id = str(p.id ?? p._id);
  const name = str(p.Name);
  if (!id || !name) return [];
  const opts = (Array.isArray(p.Options) ? p.Options : []) as unknown[];
  const rec = (Array.isArray(p.recPrices) ? p.recPrices : []) as unknown[];
  const recSale = (Array.isArray(p.recSpecialPrices) ? p.recSpecialPrices : []) as unknown[];
  const med = (Array.isArray(p.medicalPrices) ? p.medicalPrices : Array.isArray(p.Prices) ? p.Prices : []) as unknown[];
  const kids = (((p.POSMetaData as { children?: unknown[] } | undefined)?.children) || []) as Array<Record<string, unknown>>;
  const brand = str((p as { brandName?: unknown }).brandName ?? (p.brand as { name?: unknown } | undefined)?.name);
  const specials = (p.specialData as { saleSpecials?: Array<{ specialName?: unknown }> } | undefined)?.saleSpecials;
  const saleNote = Array.isArray(specials) ? str(specials.map((s) => s?.specialName).filter(Boolean).join(" · ")) : null;
  const raw = compactRaw(p, ["Name", "Options", "recPrices", "recSpecialPrices", "medicalPrices", "Prices", "POSMetaData", "brandName", "brand", "type", "subcategory", "strainType", "THCContent", "CBDContent", "Image", "images", "description", "specialData"]);
  return opts.map((o, i) => {
    const size = str(o);
    const regular = price(rec[i]);
    const kid = kids.find((k) => str(k.option) === size) || null;
    const qty = num(kid?.quantityAvailable ?? kid?.quantity);
    return finish({
      product_key: `${id}|${size ?? i}`,
      store_product_id: id,
      name, brand,
      category: str(p.type), subcategory: str(p.subcategory), strain_type: str(p.strainType),
      size_text: size,
      thc_text: potency(p.THCContent), cbd_text: potency(p.CBDContent),
      price_regular: regular,
      price_sale: p.special ? saleBelow(recSale[i], regular) : null,
      price_medical: price(med[i]),
      sale_note: p.special ? saleNote : null,
      in_stock: qty != null ? qty > 0 : null,
      qty: qty != null ? Math.trunc(qty) : null,
      product_url: null, // the record names no product page (cName is kept in raw)
      image_url: firstUrl(p.Image, p.images),
      description: desc(p.description),
      raw,
    });
  });
}

// ---- Sweed -------------------------------------------------------------------
export function sweedProducts(p: Record<string, unknown>): StoreProduct[] {
  const pid = str(p.id);
  const name = str(p.name ?? p.customName);
  if (!pid || !name) return [];
  const variants = (Array.isArray(p.variants) ? p.variants : []) as Array<Record<string, unknown>>;
  const strain = p.strain as { prevalence?: { name?: unknown } } | undefined;
  const raw = compactRaw(p, ["name", "brand", "category", "subcategory", "strain", "images", "description", "variants", "effects"]);
  const out: StoreProduct[] = [];
  for (const v of variants) {
    if (/^medical$/i.test(String(v.saleType || ""))) continue;
    const us = v.unitSize as { value?: unknown; unitAbbr?: unknown } | undefined;
    const size = str(v.name) ?? (us?.value != null ? `${us.value}${String(us.unitAbbr || "").toLowerCase()}` : null);
    const unit = String(us?.unitAbbr || "").toLowerCase();
    const regular = price(v.price);
    const promos = (Array.isArray(v.promos) ? v.promos : []) as Array<{ name?: unknown; shortName?: unknown }>;
    const qty = num(v.availableQty);
    const lab = v.labTests as { thc?: unknown; cbd?: unknown } | undefined;
    out.push(finish({
      product_key: `${pid}|${str(v.id) ?? size}`,
      store_product_id: pid,
      name,
      brand: str((p.brand as { name?: unknown } | undefined)?.name),
      category: str((p.category as { name?: unknown } | undefined)?.name),
      subcategory: str((p.subcategory as { name?: unknown } | undefined)?.name),
      strain_type: str(strain?.prevalence?.name),
      size_text: size,
      grams: unit === "g" ? num(us?.value) : null,
      mg_total: unit === "mg" ? num(us?.value) : null,
      pack_count: num(v.unitsInPackage),
      thc_text: potency(lab?.thc), cbd_text: potency(lab?.cbd),
      price_regular: regular,
      price_sale: saleBelow(v.promoPrice, regular),
      price_medical: null,
      sale_note: str(promos.map((x) => x?.name ?? x?.shortName).filter(Boolean).join(" · ")),
      in_stock: qty != null ? qty > 0 : null,
      qty: qty != null ? Math.trunc(qty) : null,
      product_url: null, // built by the storefront from category + canonicalName (kept in raw); not stated in the record
      image_url: firstUrl(v.images, p.images),
      description: desc(p.description),
      raw: { ...raw, variant: compactRaw(v, ["name", "unitSize", "unitsInPackage", "price", "promoPrice", "promos", "availableQty", "labTests", "images"]) },
    }));
  }
  return out;
}

// ---- Joint -------------------------------------------------------------------
export function jointProducts(s: Record<string, unknown>): StoreProduct[] {
  const id = str(s.jointId ?? s.id);
  const name = str(s.name);
  if (!id || !name) return [];
  const variants = (Array.isArray(s.variants) ? s.variants : []) as Array<Record<string, unknown>>;
  const hi = num(s.potencyThcRangeHigh);
  const lo = num(s.potencyThcRangeLow);
  const unit = /PERCENT/i.test(String(s.potencyThcUnit || "")) ? "%" : /MILLI/i.test(String(s.potencyThcUnit || "")) ? "mg" : "";
  // The menu's own display text first ("28.1%"), then the numbers.
  const pots = (Array.isArray(s.potencies) ? s.potencies : []) as Array<{ type?: unknown; displayValue?: unknown }>;
  const potText = (type: string) => str(pots.find((x) => String(x?.type || "").toUpperCase() === type)?.displayValue);
  const thc = str(s.potencyThcDisplayValue) ?? potText("THC") ?? (hi != null && hi > 0 ? (lo != null && lo > 0 && lo !== hi ? `${lo}-${hi}${unit}` : `${hi}${unit}`) : null);
  const cbd = str(s.potencyCbdDisplayValue) ?? potText("CBD");
  const description = typeof s.descriptionHtml === "string" ? desc(s.descriptionHtml.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")) : desc(s.description);
  const raw = compactRaw(s, ["name", "brandName", "category", "subCategory", "variants", "potencyThcRangeHigh", "potencyThcRangeLow", "potencyThcUnit", "potencyThcDisplayValue", "potencyCbdDisplayValue", "potencies", "description", "descriptionHtml", "images", "image", "primaryImage", "strainType"]);
  const out: StoreProduct[] = [];
  for (const v of variants) {
    if (v.menuType && !/RECREATIONAL/i.test(String(v.menuType))) continue;
    const size = str(v.option);
    const regular = price(v.price);
    const specials = (Array.isArray(v.appliedSpecials) ? v.appliedSpecials : []) as Array<{ specialName?: unknown; name?: unknown; specialType?: unknown }>;
    out.push(finish({
      product_key: `${id}|${size ?? ""}`,
      store_product_id: id,
      name, brand: str(s.brandName), category: str(s.category), subcategory: str(s.subCategory),
      strain_type: str(s.strainType),
      size_text: size, thc_text: thc, cbd_text: cbd,
      price_regular: regular,
      price_sale: saleBelow(v.specialPrice, regular),
      price_medical: null,
      sale_note: str(specials.map((x) => x?.specialName ?? x?.name).filter(Boolean).join(" · ")),
      in_stock: null, qty: null,
      product_url: null,
      image_url: firstUrl(s.primaryImage, s.image, s.images),
      description,
      raw,
    }));
  }
  return out;
}

// ---- LeafBridge (Dutchie-shaped) ------------------------------------------------
export function leafbridgeProducts(p: Record<string, unknown>): StoreProduct[] {
  const id = str(p.id);
  const name = str(p.name);
  if (!id || !name) return [];
  const types = (Array.isArray(p.menuTypes) ? p.menuTypes : []) as unknown[];
  if (types.length && !types.some((t) => /REC/i.test(String(t)))) return [];
  const variants = (Array.isArray(p.variants) ? p.variants : []) as Array<Record<string, unknown>>;
  const raw = compactRaw(p, ["name", "brand", "category", "subcategory", "variants", "potencyThc", "potencyCbd", "image", "images", "description", "strainType"]);
  return variants.map((v) => {
    const size = str(v.option);
    const regular = price(v.priceRec);
    const qty = num(v.quantity);
    return finish({
      product_key: `${id}|${size ?? ""}`,
      store_product_id: id,
      name,
      brand: str((p.brand as { name?: unknown } | null | undefined)?.name),
      category: str(p.category), subcategory: str(p.subcategory), strain_type: str(p.strainType),
      size_text: size, thc_text: potency(p.potencyThc), cbd_text: potency(p.potencyCbd),
      price_regular: regular,
      price_sale: saleBelow(v.specialPriceRec, regular),
      price_medical: price(v.priceMed),
      sale_note: null,
      in_stock: qty != null ? qty > 0 : null,
      qty: qty != null ? Math.trunc(qty) : null,
      product_url: null,
      image_url: firstUrl(p.image, p.images),
      description: desc(p.description),
      raw,
    });
  });
}

// ---- Cresco (one record per batch of one product at this store) ------------------
export function crescoProducts(r: Record<string, unknown>): StoreProduct[] {
  const sku = r.sku as { hidden?: unknown; product?: Record<string, unknown> | null } | null | undefined;
  const prod = (sku?.product || {}) as Record<string, unknown>;
  if (r.hidden || sku?.hidden) return [];
  if (r.usage_type && !/rec/i.test(String(r.usage_type))) return [];
  const skuId = str(r.sku_id ?? r.product_id);
  const name = str(r.ecomm_display_name ?? r.name ?? prod.name);
  if (!skuId || !name) return [];
  const regular = price(r.price_rec ?? r.price);
  const qty = num(r.remaining_sellable_qty ?? r.total_remaining_sellable_qty);
  const special = r.applied_special as { title?: unknown } | null | undefined;
  const thcPct = num(r.bt_potency_thc_total ?? r.potency_thc_total);
  const usable = num(r.usable_thc ?? prod.usable_thc);
  const cbd = num(prod.usable_cbd);
  return [finish({
    product_key: `${skuId}|${str(r.id) ?? ""}`,
    store_product_id: skuId,
    name,
    brand: str(r.brand ?? (prod.brand as { name?: unknown } | null | undefined)?.name),
    category: str(prod.category), subcategory: str(prod.sub_category), strain_type: str(prod.strain_type ?? prod.strain),
    size_text: str(prod.weight),
    grams: num(prod.weight_in_g) || null,
    pack_count: num(prod.count) || null,
    thc_text: thcPct != null && thcPct > 0 ? `${thcPct}%` : usable != null && usable > 0 ? `${usable}mg` : null,
    cbd_text: cbd != null && cbd > 0 ? `${cbd}mg` : null,
    price_regular: regular,
    price_sale: saleBelow(r.discounted_price, regular),
    price_medical: null,
    sale_note: str(special?.title),
    in_stock: qty != null ? qty > 0 : null,
    qty: qty != null ? Math.trunc(qty) : null,
    product_url: null,
    image_url: firstUrl(r.image_url, prod.image_url, prod.images),
    description: desc(prod.description ?? r.description),
    raw: compactRaw({ ...r, sku: undefined, product: compactRaw(prod, ["name", "brand", "category", "sub_category", "weight", "weight_in_g", "count", "usable_thc", "usable_cbd", "description", "images", "image_url"]) },
      ["name", "ecomm_display_name", "brand", "price", "price_rec", "discounted_price", "remaining_sellable_qty", "total_remaining_sellable_qty", "applied_special", "bt_potency_thc_total", "potency_thc_total", "usable_thc", "image_url", "description"]),
  })];
}

// ---- Jane (Algolia / dmerch / Bloom all carry the same record) --------------------
const JANE_WEIGHT_KEY: Record<string, string> = {
  "half gram": "half_gram", gram: "gram", "two gram": "two_gram", "eighth ounce": "eighth_ounce",
  "quarter ounce": "quarter_ounce", "half ounce": "half_ounce", ounce: "ounce", each: "each",
};
const JANE_GRAMS: Record<string, number> = { half_gram: 0.5, gram: 1, two_gram: 2, eighth_ounce: 3.5, quarter_ounce: 7, half_ounce: 14, ounce: 28 };

export function janeProducts(r: Record<string, unknown>): StoreProduct[] {
  const types = (Array.isArray(r.store_types) ? r.store_types : []) as unknown[];
  if (types.length && !types.some((t) => /rec|adult/i.test(String(t)))) return [];
  const id = str(r.product_id ?? r.objectID);
  const name = str(r.name);
  if (!id || !name) return [];
  const weights = ((Array.isArray(r.available_weights) && r.available_weights.length ? r.available_weights : ["each"]) as unknown[]).map(String);
  const pots = (Array.isArray(r.inventory_potencies) ? r.inventory_potencies : []) as Array<{ price_id?: unknown; thc_potency?: unknown; cbd_potency?: unknown }>;
  const mapped = ["name", "brand", "kind", "kind_subtype", "root_subtype", "category", "type", "available_weights", "amount", "net_weight_grams", "percent_thc", "percent_cbd", "inventory_potencies", "image_urls", "photos", "product_photos", "description", "special_title", "store_types", "lab_results", "lab_result_urls"];
  const priceKeys = Object.keys(r).filter((k) => /^(price|special_price|discounted_price|max_cart_quantity)_/.test(k));
  const raw = compactRaw(r, [...mapped, ...priceKeys]);
  const out: StoreProduct[] = [];
  for (const w of weights) {
    const key = JANE_WEIGHT_KEY[w.toLowerCase()] ?? w.toLowerCase().replace(/\s+/g, "_");
    const regular = price(r[`price_${key}`]);
    if (regular == null) continue;
    const sp = r[`special_price_${key}`] as { discount_price?: unknown } | undefined;
    const sale = saleBelow(r[`discounted_price_${key}`] ?? sp?.discount_price, regular);
    const pot = pots.find((x) => String(x.price_id) === key);
    const thcN = num(pot?.thc_potency) || num(r.percent_thc);
    const cbdN = num(pot?.cbd_potency) || num(r.percent_cbd);
    const isEach = key === "each";
    out.push(finish({
      product_key: `${id}|${key}`,
      store_product_id: id,
      name,
      brand: str(r.brand),
      category: str(r.kind),
      subcategory: str(r.kind_subtype ?? r.root_subtype),
      strain_type: str(r.category ?? r.type),
      size_text: isEach ? str(r.amount) ?? "each" : w,
      grams: isEach ? (num(r.net_weight_grams) || null) : JANE_GRAMS[key] ?? null,
      thc_text: thcN != null && thcN > 0 ? (isEach && r.kind === "edible" ? null : `${thcN}%`) : null,
      cbd_text: cbdN != null && cbdN > 0 ? `${cbdN}%` : null,
      price_regular: regular,
      price_sale: sale,
      price_medical: null,
      sale_note: sale != null ? str(r.special_title) : null,
      in_stock: null, // Jane's max_cart_quantity is a cart limit, not stock
      qty: null,
      product_url: null, // slugs kept in raw; the page path isn't stated in the record
      image_url: firstUrl(r.image_urls, r.photos),
      description: desc(r.description),
      raw,
    }));
  }
  return out;
}

// ---- Treez / GapCommerce HTML cards -------------------------------------------------
const CARD_CONDITIONAL = /\b\d+\s*(?:for|\/)\s*\$\s?\d|\bbogo\b|\bbuy\s+(?:\d|one|two)|\bmix\s*(?:&|and|n)\s*match|\bbundle\b/i;
export function htmlCardProducts(card: { href: string; name: string; lines: string[] }, pageCategory: string, pageUrl: string): StoreProduct[] {
  const lines = card.lines.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const name = str(card.name.replace(/^go to\s+/i, ""));
  if (!name || !card.href) return [];
  let url: string | null = null;
  try { url = new URL(card.href, pageUrl).toString(); } catch { url = null; }
  const text = lines.join("\n");
  const P = String.raw`\$\s?(\d{1,4}(?:\.\d{2})?)(?!\.?\d)`;
  const re = new RegExp(String.raw`${P}\s*(?:\n\s*)?(?:${P}\s*(?:\n\s*)?)?\/\s*(?:\n\s*)?(?:(\d+(?:\.\d+)?)\s?(g|mg|oz)|(each))\b(?:\s*(?:\n\s*)?${P}(?!\s*(?:\n\s*)?\/))?`, "gi");
  const strain = lines.find((l) => /^(indica|sativa|hybrid)(?:[- ]dominant)?$/i.test(l)) || null;
  const thc = text.match(/\bTHC\b[^\d\n]{0,6}(\d{1,3}(?:\.\d+)?)\s?(%|mg)/i);
  const cbd = text.match(/\bCBD\b[^\d\n]{0,6}(\d{1,3}(?:\.\d+)?)\s?(%|mg)/i);
  const note = lines.find((l) => CARD_CONDITIONAL.test(l) || /^(sale|special|deal)\b/i.test(l)) || null;
  const out: StoreProduct[] = [];
  for (const m of text.matchAll(re)) {
    const prices = [m[1], m[2], m[6]].filter(Boolean).map(Number);
    const size = m[5] ? "each" : `${m[3]}${m[4].toLowerCase()}`;
    const regular = Math.max(...prices);
    const low = Math.min(...prices);
    out.push(finish({
      product_key: `${card.href}|${size}`,
      store_product_id: card.href,
      name, brand: null, // the card's brand line isn't marked as one; the lines are kept in raw
      category: pageCategory, subcategory: null, strain_type: strain,
      size_text: size,
      thc_text: thc ? `${thc[1]}${thc[2].toLowerCase()}` : null,
      cbd_text: cbd ? `${cbd[1]}${cbd[2].toLowerCase()}` : null,
      price_regular: price(regular),
      price_sale: prices.length === 2 && low < regular ? price(low) : null,
      price_medical: null,
      sale_note: note,
      in_stock: /\bsold out\b|\bout of stock\b/i.test(text) ? false : null,
      qty: null,
      product_url: url,
      image_url: null,
      description: null,
      raw: { lines: lines.slice(0, 30) },
    }));
  }
  // A card with no "$x / size" pair but exactly one price (accessories, singles): one row, size from the name if it has one.
  if (!out.length) {
    const all = [...new Set([...text.matchAll(/\$\s?(\d{1,4}(?:\.\d{2})?)(?!\.?\d)/g)].map((m) => Number(m[1])))];
    if (all.length === 1) {
      out.push(finish({
        product_key: `${card.href}|`, store_product_id: card.href, name, brand: null, category: pageCategory, subcategory: null, strain_type: strain,
        size_text: null, thc_text: thc ? `${thc[1]}${thc[2].toLowerCase()}` : null, cbd_text: cbd ? `${cbd[1]}${cbd[2].toLowerCase()}` : null,
        price_regular: price(all[0]), price_sale: null, price_medical: null, sale_note: note,
        in_stock: /\bsold out\b|\bout of stock\b/i.test(text) ? false : null, qty: null,
        product_url: url, image_url: null, description: null, raw: { lines: lines.slice(0, 30) },
      }));
    }
  }
  return out;
}

// ---- Collector -----------------------------------------------------------------------
export type ProductPlatform = "dutchie" | "sweed" | "joint" | "jane" | "treez" | "leafbridge" | "cresco";

/** Products seen on one store's menu this run, deduped by product_key (first one wins). */
export class StoreProductSet {
  private byKey = new Map<string, StoreProduct>();
  categories = new Set<string>();
  add(list: StoreProduct[]): void {
    for (const p of list) {
      if (!this.byKey.has(p.product_key)) this.byKey.set(p.product_key, p);
      if (p.category) this.categories.add(p.category);
    }
  }
  get size(): number { return this.byKey.size; }
  list(): StoreProduct[] { return [...this.byKey.values()]; }
}

/** Run each mapper safely: one bad record never stops the rest. */
export function mapSafely<T>(records: T[] | null | undefined, fn: (r: T) => StoreProduct[]): StoreProduct[] {
  const out: StoreProduct[] = [];
  for (const r of records || []) {
    try { if (r && typeof r === "object") out.push(...fn(r)); } catch { /* skip one malformed record */ }
  }
  return out;
}

// ---- Writer (service key, --apply only) ----------------------------------------------
export const STORE_PRODUCTS_TABLE = "store_products";
export const STORE_PRODUCTS_MIGRATION = "sql/migrations/2026-12-30-build2-store-details.sql";

type Existing = { id: number; product_key: string; price_regular: number | null; price_sale: number | null; price_medical: number | null; in_stock: boolean | null; qty: number | null; last_changed_at: string };

const same = (a: number | null, b: number | null) => (a == null && b == null) || (a != null && b != null && Math.abs(Number(a) - Number(b)) < 0.005);
export function productChanged(old: Existing, p: StoreProduct): boolean {
  return !same(old.price_regular, p.price_regular) || !same(old.price_sale, p.price_sale) || !same(old.price_medical, p.price_medical) || old.in_stock !== p.in_stock || !same(old.qty, p.qty);
}

function isMissingTable(status: number, text: string): boolean {
  return (status === 404 || status === 400) && /PGRST205|42P01|could not find the table|does not exist/i.test(text);
}

/**
 * Upsert this run's products for one store; add a price/stock history row for
 * each new product and each one whose price or stock changed. Products not
 * seen this run are left as they are (their last_seen_at says when). Never throws.
 */
export async function saveStoreProducts(
  env: { supabaseUrl: string; serviceKey: string },
  slug: string,
  platform: string,
  products: StoreProduct[],
  now: Date = new Date()
): Promise<{ saved: number; added: number; changed: number; skipped?: string }> {
  if (!products.length) return { saved: 0, added: 0, changed: 0 };
  const H = { apikey: env.serviceKey, Authorization: `Bearer ${env.serviceKey}` };
  const base = `${env.supabaseUrl}/rest/v1`;
  const nowIso = now.toISOString();
  const call = async (path: string, init: RequestInit = {}) => {
    const r = await fetch(`${base}/${path}`, { ...init, headers: { ...H, ...(init.headers as Record<string, string>) }, signal: AbortSignal.timeout(30_000) });
    const text = await r.text();
    return { ok: r.ok, status: r.status, text };
  };
  try {
    const existing = new Map<string, Existing>();
    for (let offset = 0; offset < 50_000; offset += 1000) {
      const r = await call(`${STORE_PRODUCTS_TABLE}?select=id,product_key,price_regular,price_sale,price_medical,in_stock,qty,last_changed_at&listing_slug=eq.${encodeURIComponent(slug)}&platform=eq.${encodeURIComponent(platform)}&project_tag=eq.green&order=id&limit=1000&offset=${offset}`);
      if (!r.ok) {
        if (isMissingTable(r.status, r.text)) return { saved: 0, added: 0, changed: 0, skipped: `table ${STORE_PRODUCTS_TABLE} not found (${STORE_PRODUCTS_MIGRATION} not applied yet)` };
        return { saved: 0, added: 0, changed: 0, skipped: `read failed (${r.status}): ${r.text.slice(0, 120)}` };
      }
      const rows = JSON.parse(r.text) as Existing[];
      for (const row of rows) existing.set(row.product_key, row);
      if (rows.length < 1000) break;
    }
    let added = 0;
    let changed = 0;
    const history: Array<{ key: string }> = [];
    const rows = products.map((p) => {
      const old = existing.get(p.product_key);
      const isNew = !old;
      const moved = old ? productChanged(old, p) : false;
      if (isNew) added++;
      if (moved) changed++;
      if (isNew || moved) history.push({ key: p.product_key });
      return {
        listing_slug: slug, platform, ...p,
        last_seen_at: nowIso,
        last_changed_at: isNew || moved ? nowIso : old!.last_changed_at,
        project_tag: "green",
      };
    });
    const ids = new Map<string, number>();
    for (let i = 0; i < rows.length; i += 500) {
      const r = await call(`${STORE_PRODUCTS_TABLE}?on_conflict=listing_slug,platform,product_key&select=id,product_key`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify(rows.slice(i, i + 500)),
      });
      if (!r.ok) return { saved: i, added, changed, skipped: `write failed (${r.status}): ${r.text.slice(0, 120)}` };
      for (const x of JSON.parse(r.text) as Array<{ id: number; product_key: string }>) ids.set(x.product_key, x.id);
    }
    const byKey = new Map(products.map((p) => [p.product_key, p]));
    const changes = history
      .map((h) => ({ id: ids.get(h.key), p: byKey.get(h.key)! }))
      .filter((x) => x.id != null)
      .map(({ id, p }) => ({ product_id: id, listing_slug: slug, seen_at: nowIso, price_regular: p.price_regular, price_sale: p.price_sale, price_medical: p.price_medical, in_stock: p.in_stock, qty: p.qty, project_tag: "green" }));
    for (let i = 0; i < changes.length; i += 1000) {
      const r = await call("store_product_changes", { method: "POST", headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(changes.slice(i, i + 1000)) });
      if (!r.ok) return { saved: rows.length, added, changed, skipped: `history write failed (${r.status}): ${r.text.slice(0, 120)}` };
    }
    return { saved: rows.length, added, changed };
  } catch (e) {
    return { saved: 0, added: 0, changed: 0, skipped: `failed: ${(e as Error).message.slice(0, 120)}` };
  }
}
