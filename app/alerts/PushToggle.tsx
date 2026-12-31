"use client";
// "Ping my phone" (web push), Dec 27, 2026. One notification a day at most,
// only when the top deal near the picked town (the homepage's ticket, lib/home/topPick) is a new one. No account,
// no email, no phone number: the browser's own push address. Off in one tap.
import { useEffect, useState } from "react";
import { savedTownIn } from "../../lib/savedTown";
import { VAPID_PUBLIC_KEY } from "../../lib/pushKeys";
import { CENTRAL_IL_CITIES } from "../../lib/constants/regions";

type State = "checking" | "unsupported" | "iphone-home" | "blocked" | "off" | "on" | "busy" | "error";

function keyBytes(b64: string): Uint8Array {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export default function PushToggle({ defaultCity }: { defaultCity?: string | null }) {
  const [state, setState] = useState<State>("checking");
  const [city, setCity] = useState(defaultCity || "Peoria");
  // Dec 29, 2026: with no town from the page, use the town this phone picked.
  useEffect(() => {
    if (defaultCity) return;
    const t = savedTownIn(CENTRAL_IL_CITIES.map((c) => c.name));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the saved town
    if (t) setCity(t);
  }, [defaultCity]);

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setState(ios && !standalone ? "iphone-home" : "unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const reg = await navigator.serviceWorker.getRegistration("/push-sw.js");
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  const turnOn = async () => {
    setState("busy");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState(perm === "denied" ? "blocked" : "off");
      const reg = await navigator.serviceWorker.register("/push-sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) as BufferSource }));
      const r = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON(), city }) });
      setState(r.ok ? "on" : "error");
    } catch {
      setState("error");
    }
  };

  const turnOff = async () => {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/push-sw.js");
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState("off");
    } catch {
      setState("error");
    }
  };

  return (
    <div className="push-box" data-state={state}>
      {state === "on" ? (
        <>
          <p className="push-msg"><b>You&rsquo;re on.</b> We&rsquo;ll ping this phone when the top deal near you changes, once a day at most.</p>
          <button type="button" className="g-btn g-btn-line g-btn-sm" onClick={turnOff}>Turn off</button>
        </>
      ) : state === "iphone-home" ? (
        <p className="push-msg">On iPhone: tap Share, then <b>Add to Home Screen</b>. Open PuffPrice from there and this button will work.</p>
      ) : state === "unsupported" ? (
        <p className="push-msg">This browser can&rsquo;t do phone alerts. The Monday email works everywhere.</p>
      ) : state === "blocked" ? (
        <p className="push-msg">Notifications are blocked for PuffPrice in this browser&rsquo;s settings. Allow them there, then come back.</p>
      ) : (
        <>
          <label className="push-city">
            <span>Near</span>
            <select value={city} onChange={(e) => setCity(e.target.value)} aria-label="Town for alerts">
              {CENTRAL_IL_CITIES.map((c) => (
                <option key={c.slug} value={c.name}>{c.name}</option>
              ))}
            </select>
          </label>
          <p className="push-msg">Pick the town you shop near. A town with no store of its own gets the deals nearest it.</p>
          <button type="button" className="g-btn g-btn-sm" onClick={turnOn} disabled={state === "busy" || state === "checking"}>
            {state === "busy" ? "Turning on…" : "Ping my phone"}
          </button>
          {state === "error" && <p className="push-msg">That didn&rsquo;t take. Try again in a minute.</p>}
        </>
      )}
    </div>
  );
}
