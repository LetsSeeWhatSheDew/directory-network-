import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { storeLogo, LOGO_SLUGS } from "../../lib/storeLogos";

test("every mapped store logo is a file in public/logos", () => {
  for (const slug of LOGO_SLUGS) {
    const src = storeLogo(slug)!;
    assert.ok(existsSync(join(process.cwd(), "public", src)), `${slug} → ${src} missing`);
  }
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
