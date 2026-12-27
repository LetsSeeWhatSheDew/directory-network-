import test from "node:test";
import assert from "node:assert/strict";
import { cleanSub, cleanCity } from "../../lib/push";
import { VAPID_PUBLIC_KEY } from "../../lib/pushKeys";

const good = { endpoint: "https://fcm.googleapis.com/fcm/send/abc123def456", keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } };

test("push: a real-looking subscription passes, junk doesn't", () => {
  assert.deepEqual(cleanSub(good), good);
  assert.equal(cleanSub({ ...good, endpoint: "http://insecure.example/x" }), null);
  assert.equal(cleanSub({ ...good, keys: { p256dh: "<script>", auth: "x" } }), null);
  assert.equal(cleanSub(null), null);
});

test("push: only our Central Illinois towns are kept", () => {
  assert.equal(cleanCity("peoria"), "Peoria");
  assert.equal(cleanCity("Chicago"), null);
  assert.equal(cleanCity(42), null);
});

test("push: the public key is a P-256 key in base64url (87 chars), never the private one", () => {
  assert.match(VAPID_PUBLIC_KEY, /^[A-Za-z0-9_-]{87}$/);
});
