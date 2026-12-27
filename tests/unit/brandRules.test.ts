import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { brand } from "../../lib/brand";

// Gold Leaf brand rules, locked in (Dec 27, 2026; Matthew: "lock ALL OF THIS in").
// 1. No weed, leaf, bud or smoke pictures in PuffPrice's own art. Illinois
//    bars leaf images in cannabis ads (410 ILCS 705/55-20(a)(6)); the mark is
//    an unlit pre-roll (Dec 12) and the mascot art has no leaf, bud or smoke (Dec 14).
//    Stores' own logos are theirs and stay as they are (nuEra's included;
//    Matthew Dec 27: "I want their logos back the way that we had them").
// 2. Cards stay on the Gold Leaf palette: the store-card switch only takes the
//    three approved values.
// 3. No monospace on the page: --font-mono ends up as Instrument Sans.

const ROOT = join(__dirname, "..", "..");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const IMG = /\.(svg|png|webp|jpe?g|gif|avif|ico)$/i;
const BANNED_NAME = /leaf|weed|marijuana|smok|lighter|matches|(^|[^a-z])bud(s|-|_|\.|$)|bong|blunt|joint|plant|hemp|kush/i;

test("no image the site serves is named after weed, leaves, buds or smoke", () => {
  const bad = walk(join(ROOT, "public"))
    .filter((p) => IMG.test(p) && BANNED_NAME.test(p.replace(ROOT, "")))
    .map((p) => p.replace(ROOT, ""));
  assert.deepEqual(bad, []);
});

test("no served SVG draws a cannabis leaf", () => {
  const bad = walk(join(ROOT, "public"))
    .filter((p) => /\.svg$/i.test(p))
    .filter((p) => /cannabis|leaflet|marijuana|weed|7-leaf|five-leaf/i.test(readFileSync(p, "utf8")))
    .map((p) => p.replace(ROOT, ""));
  assert.deepEqual(bad, []);
});

test("no CSS or page loads a leaf pattern or bud photo", () => {
  const files = [...walk(join(ROOT, "app")), ...walk(join(ROOT, "lib"))].filter((p) => /\.(css|tsx?|jsx?)$/.test(p));
  const bad: string[] = [];
  for (const f of files) {
    const s = readFileSync(f, "utf8");
    if (/url\(["']?\/[^)]*(leaf|bud|weed|smok)[^)]*\)|src=["'{`][^"'}`]*\/(?:[^"'}`/]*)(leaf|bud|weed|smok)[^"'}`]*\.(svg|png|webp|jpe?g)/i.test(s)) bad.push(f.replace(ROOT, ""));
  }
  assert.deepEqual(bad, []);
});

test("store cards use an approved style", () => {
  assert.ok(["tint", "full", "mark"].includes(brand.storeCardStyle), brand.storeCardStyle);
  const css = readFileSync(join(ROOT, "app/components/gold/gold.css"), "utf8");
  for (const v of ["tint", "full", "mark"].filter((x) => x !== "tint")) {
    assert.ok(css.includes(`html[data-brand="${v}"]`), `gold.css has no rules for the "${v}" card style`);
  }
});

test("the last --font-mono on :root is Instrument Sans (no monospace prices)", () => {
  const css = readFileSync(join(ROOT, "app/globals.css"), "utf8");
  const all = [...css.matchAll(/:root\s*\{[^}]*?--font-mono:\s*([^;]+);/g)].map((m) => m[1]);
  assert.ok(all.length > 0);
  assert.match(all[all.length - 1], /Instrument Sans|--font-body-loaded/);
});

test("every store with a logo file shows it (Matthew Dec 27: logos back the way we had them)", async () => {
  const { storeBrand } = await import("../../lib/storeLogos");
  const { storeImageUrl } = await import("../../lib/storeImage");
  for (const slug of ["nuera-east-peoria", "ascend-cannabis-horizon-drive", "beyond-hello-peoria", "noxx-east-peoria"]) {
    assert.ok(storeBrand(slug), slug);
    assert.ok(storeImageUrl(null, slug), `${slug} tile has no logo`);
  }
  const kit = readFileSync(join(ROOT, "app/components/gold/Kit.tsx"), "utf8");
  assert.match(kit, /g-group-logo/, "store groups lost their logo");
});
