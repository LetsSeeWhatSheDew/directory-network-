import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanProduct, cleanBrand } from "../../lib/menuPrices";

test("cleanProduct drops size, category and repeated brand, and re-cases shouted names", () => {
  assert.equal(cleanProduct("BLACK VELVET COOKIES | 3.5G | GRAFFITI", null), "Black Velvet Cookies · Graffiti");
  assert.equal(cleanProduct("Sol Canna | Cartridge | Maui Wowie", "Sol Canna"), "Maui Wowie");
  assert.equal(cleanProduct("Bluenana | Graffiti - 3.5 g", null), "Bluenana · Graffiti");
  assert.equal(cleanProduct("STRAWBERRY LEMONADE SWIRL (10PK)", "BETTY'S EDDIES"), "Strawberry Lemonade Swirl (10pk)");
});

test("cleanProduct leaves normal names alone", () => {
  assert.equal(cleanProduct("GMO", "High Supply"), "GMO");
  assert.equal(cleanProduct("The Fruits - Indica [10pk] (100mg)", "OGeez!"), "The Fruits - Indica [10pk] (100mg)");
  assert.equal(cleanProduct("", null), "");
});

test("cleanBrand re-cases all-caps brands but keeps stylized short ones", () => {
  assert.equal(cleanBrand("BETTY'S EDDIES"), "Betty's Eddies");
  assert.equal(cleanBrand("RYTHM"), "RYTHM");
  assert.equal(cleanBrand(null), null);
});
