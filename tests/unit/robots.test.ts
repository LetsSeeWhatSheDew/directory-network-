import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRobots, robotsAllows } from "../../lib/scraper/cil-deal-scraper";

test("a longer Allow beats a shorter Disallow (WordPress default)", () => {
  const r = parseRobots("User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n");
  assert.equal(robotsAllows(r, "/wp-admin/admin-ajax.php"), true);
  assert.equal(robotsAllows(r, "/wp-admin/options.php"), false);
  assert.equal(robotsAllows(r, "/shop/"), true);
});

test("Disallow everything still blocks everything", () => {
  const r = parseRobots("User-agent: *\nDisallow: /\n");
  assert.equal(robotsAllows(r, "/"), false);
  assert.equal(robotsAllows(r, "/menu"), false);
});

test("rules for other user agents are ignored; comments are stripped", () => {
  const r = parseRobots("User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /private # keep out\n");
  assert.equal(robotsAllows(r, "/menu"), true);
  assert.equal(robotsAllows(r, "/private/x"), false);
});

test("on an equal-length tie, Allow wins", () => {
  const r = parseRobots("User-agent: *\nDisallow: /a\nAllow: /a\n");
  assert.equal(robotsAllows(r, "/a/b"), true);
});
