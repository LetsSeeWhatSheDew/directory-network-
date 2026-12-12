import { test } from "node:test";
import assert from "node:assert/strict";
import { productOf, closestList } from "../../lib/exhale";

const t = (deal_title: string) => productOf({ deal_title });

test("productOf says what to ask for at the counter", () => {
  assert.equal(t("35% off Revolution"), "Revolution products");
  assert.equal(t("Products up to 55% off"), "Products up to 55% off");
  assert.equal(t("Select 35% off"), "Select items");
  assert.equal(t("30% off Select"), "Most products in the store");
  assert.equal(t("Saturday's | 40% Off Cresco Brands"), "Cresco Brands");
  assert.equal(t("50% off Dr. Greenthumb 3.5g Flower"), "Dr. Greenthumb 3.5g Flower");
  assert.equal(t("30% off Green Growth Group products"), "Green Growth Group products");
  assert.equal(t("25% off All Edibles"), "All Edibles");
});

test("closestList puts the nearest store first, one deal per store", () => {
  const deals = [
    { deal_id: "a", slug: "far", deal_title: "50% off X 3.5g Flower", discount_value: 50, discount_unit: "percent", lat: 40.66, lng: -89.58 },
    { deal_id: "b", slug: "near", deal_title: "20% off Y 3.5g Flower", discount_value: 20, discount_unit: "percent", lat: 40.771, lng: -89.655 },
    { deal_id: "c", slug: "near", deal_title: "30% off Z 3.5g Flower", discount_value: 30, discount_unit: "percent", lat: 40.771, lng: -89.655 },
  ];
  const out = closestList(deals, 4, { city: "Peoria", lat: 40.7714, lng: -89.655 });
  assert.deepEqual(out.map((d) => d.deal_id), ["c", "a"]);
});

test("productOf keeps real product names intact", () => {
  assert.equal(t("50% off Incredibles 100mg 1:1 THC:CBG Gummies"), "Incredibles 100mg 1:1 THC:CBG Gummies");
  assert.equal(t("40% off Pumpkin Bites"), "Pumpkin Bites");
  assert.equal(t("12 Days of Christmas: 35% off Enliven edibles"), "Enliven edibles");
});
