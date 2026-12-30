import test from "node:test";
import assert from "node:assert/strict";
import { letterName, storeAliases } from "../../lib/reportAlias";

test("letters run A..Z then AA", () => {
  assert.equal(letterName(0), "Store A");
  assert.equal(letterName(25), "Store Z");
  assert.equal(letterName(26), "Store AA");
});

test("own store is Your store; others in table order; extras next; stable", () => {
  const a = storeAliases("me", ["x", "me", "y"]);
  assert.equal(a("me"), "Your store");
  assert.equal(a("x"), "Store A");
  assert.equal(a("y"), "Store B");
  assert.equal(a("z"), "Store C");
  assert.equal(a("x"), "Store A");
});
