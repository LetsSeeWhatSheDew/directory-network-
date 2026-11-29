import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { storeLogo, storeBrand, LOGO_SLUGS } from "../../lib/storeLogos";

test("every mapped store logo and watermark is a file in public/logos", () => {
  for (const slug of LOGO_SLUGS) {
    const src = storeLogo(slug)!;
    assert.ok(existsSync(join(process.cwd(), "public", src)), `${slug} → ${src} missing`);
    const b = storeBrand(slug)!;
    assert.ok(existsSync(join(process.cwd(), "public", b.mark)), `${slug} → ${b.mark} missing`);
  }
});

test("every store has its own brand colour, not the fallback", () => {
  for (const slug of LOGO_SLUGS) {
    assert.match(storeBrand(slug)!.color, /^#[0-9a-f]{6}$/);
    assert.notEqual(storeBrand(slug)!.color, "#d9ac4f", `${slug} has no colour`);
  }
  assert.equal(storeBrand("not-a-store"), null);
});

test("unknown or empty slugs get no logo (the card just leaves the badge out)", () => {
  assert.equal(storeLogo("not-a-store"), null);
  assert.equal(storeLogo(null), null);
  assert.equal(storeLogo(""), null);
});

test("the three Bloom stores carry Bloom's mark, not their old names'", () => {
  for (const s of ["beyond-hello-peoria", "revolution-dispensary-normal", "ayr-wellness-normal"]) {
    assert.equal(storeLogo(s), "/logos/bloom.webp");
  }
});
