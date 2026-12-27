// lib/dealAlertEmail.ts — the two emails behind "Email me new deals":
// the confirm email (double opt-in) and the daily digest. Table layout,
// inline styles, Breathe palette (paper, haze, deep green). Plain words,
// every line from real data. Footer always carries the 21+ line and a
// one-click way out.
import { brand } from "./brand";
import { mastheadRow, winkSignoff } from "./emailMasthead";

const C = {
  paper: "#F6F4EE",
  card: "#FFFFFF",
  ink: "#14201A",
  body: "#3A463F",
  muted: "#66706A",
  line: "#E4E1D8",
  green: "#1F4D36",
  onGreen: "#F6F4EE",
  hazeA: "#FBE9DC",
  hazeB: "#E9EFE1",
};
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif";
const SERIF = "'Instrument Serif',Georgia,'Times New Roman',serif";

export const esc = (s: string) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function alertsFrom(): string {
  return process.env.ALERTS_FROM || `${brand.name} <alerts@puffprice.com>`;
}

function shell(opts: { eyebrow: string; title: string; lede: string; body: string; footer: string; art?: string }): string {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;background:${C.paper}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${C.card};border:1px solid ${C.line};border-radius:20px;overflow:hidden">
  ${mastheadRow(opts.eyebrow.replace(`${brand.name} · `, ""))}
  <tr><td style="background:#FBF5E8;padding:22px 24px 18px;font-family:${SANS}">
    ${opts.art ? `<img src="${brand.url}/brand/email/${opts.art}" width="64" height="64" alt="" align="right" style="border:0;margin:0 0 6px 12px">` : ""}
    <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${C.green}">${esc(opts.eyebrow)}</div>
    <div style="font-family:${SERIF};font-size:28px;line-height:1.15;color:${C.ink};margin-top:6px">${esc(opts.title)}</div>
    <div style="font-size:14px;line-height:1.5;color:${C.body};margin-top:8px">${opts.lede}</div>
  </td></tr>
  <tr><td style="padding:8px 24px 24px;font-family:${SANS};color:${C.ink}">
    ${opts.body}
    <p style="font-size:12px;color:${C.muted};margin:26px 0 0;line-height:1.55;border-top:1px solid ${C.line};padding-top:14px">${winkSignoff()}${opts.footer}</p>
  </td></tr>
</table></td></tr></table></body></html>`;
}

const FOOT_21 = "For adults 21 and over. Independent: nobody pays us to rank. Deals are checked on each store's own site; confirm with the store before you go.";

// ---------------- confirm ----------------
// `ask` is what they asked for ("email me new deals" by default) and `after`
// what happens once they confirm; both default to the new-deals wording.
export function renderConfirmEmail(o: { what: string; confirmUrl: string; ask?: string; after?: string }): { subject: string; html: string; text: string } {
  const ask = o.ask || "email me new deals";
  const Ask = ask.charAt(0).toUpperCase() + ask.slice(1);
  const after = o.after || `one short email on mornings when there's something new ${o.what}. Quiet days, no email.`;
  const subject = `Confirm: ${ask} ${o.what}`;
  const body = `
    <p style="font-size:15px;line-height:1.6;margin:16px 0">Tap the button to start. After that, we'll send ${esc(after)}</p>
    <p style="margin:22px 0"><a href="${o.confirmUrl}" style="display:inline-block;background:${C.green};color:${C.onGreen};padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:700;font-size:15px">Yes, ${esc(ask)}</a></p>
    <p style="font-size:13px;color:${C.muted};line-height:1.55;margin:0">If you didn't ask for this, ignore this email. Nothing starts unless you tap the button. The link works for 7 days.</p>`;
  const html = shell({
    eyebrow: `${brand.name} · one more step`,
    title: "Confirm your email",
    lede: `You asked us to ${esc(ask)} ${esc(o.what)}.`,
    body,
    footer: FOOT_21,
  });
  const text = [
    `You asked ${brand.name} to ${ask} ${o.what}.`,
    "",
    `${Ask}? Confirm here: ${o.confirmUrl}`,
    "",
    "If you didn't ask for this, ignore this email. Nothing starts unless you confirm. The link works for 7 days.",
    "",
    FOOT_21,
  ].join("\n");
  return { subject, html, text };
}

// ---------------- digest ----------------
export type DigestDeal = {
  id: string;
  title: string;
  store: string;
  city: string;
  save: string | null; // "Save 25%"
  otd: string | null; // "Out the door: $151.80 · $75.90 each" / "Out the door: $7.16 per $10 tag"
  href: string; // absolute, with utm
};
export type DigestSection = { heading: string; deals: DigestDeal[]; stopUrl: string; stopLabel: string };

export function renderDigestEmail(o: {
  sections: DigestSection[];
  unsubscribeAllUrl: string;
  dayLabel: string; // "Thu, Sep 25"
  /** Overrides for a one-off digest (the sale-day email); defaults are the daily new-deals wording. */
  subject?: string;
  title?: string;
  lede?: string;
  why?: string;
}): { subject: string; html: string; text: string } {
  const all = o.sections.flatMap((s) => s.deals);
  const n = new Set(all.map((d) => d.id)).size;
  const lead = all[0];
  const subject =
    o.subject ||
    (n === 1 && lead
      ? `New at ${lead.store}: ${lead.title}`.slice(0, 110)
      : `${n} new deals${o.sections.length === 1 ? ` ${o.sections[0].heading.replace(/^New /, "")}` : ""} this morning`);

  const row = (d: DigestDeal) => `
    <tr><td style="padding:12px 0;border-top:1px solid ${C.line}">
      <a href="${d.href}" style="color:${C.ink};text-decoration:none;display:block">
        <div style="font-weight:700;font-size:15px;line-height:1.35">${esc(d.title)}${d.save ? ` <span style="display:inline-block;font-size:12px;font-weight:700;color:${C.green};background:${C.hazeB};padding:2px 8px;border-radius:999px;margin-left:4px">${esc(d.save)}</span>` : ""}</div>
        <div style="font-size:13px;color:${C.muted};margin-top:2px">${esc(d.store)} · ${esc(d.city)}</div>
        ${d.otd ? `<div style="font-size:13px;color:${C.body};margin-top:3px">${esc(d.otd)}</div>` : ""}
        <div style="font-size:13px;color:${C.green};margin-top:5px;font-weight:600">See the deal &rarr;</div>
      </a>
    </td></tr>`;

  const sections = o.sections
    .map(
      (s) => `
    <div style="font-family:${SERIF};font-size:21px;color:${C.ink};margin:22px 0 4px">${esc(s.heading)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${s.deals.map(row).join("")}</table>`
    )
    .join("");

  const stops = o.sections.map((s) => `<a href="${s.stopUrl}" style="color:${C.muted}">${esc(s.stopLabel)}</a>`).join(" · ");
  const footer = `${FOOT_21}<br><br>${esc(o.why || "You're getting this because you asked for it at puffprice.com.")} ${stops} · <a href="${o.unsubscribeAllUrl}" style="color:${C.muted}">Unsubscribe from all ${brand.name} email</a>`;

  const html = shell({
    eyebrow: `${brand.name} · ${o.dayLabel}`,
    title: o.title || (n === 1 ? "One new deal" : `${n} new deals`),
    lede: o.lede ? esc(o.lede) : "Posted on the store's own site since yesterday morning.",
    body: sections,
    footer,
  });

  const text = [
    `${brand.name} · ${o.dayLabel}`,
    o.lede || (n === 1 ? "One new deal since yesterday morning." : `${n} new deals since yesterday morning.`),
    "",
    ...o.sections.flatMap((s) => [
      s.heading.toUpperCase(),
      ...s.deals.map((d) => `- ${d.title}${d.save ? ` (${d.save})` : ""} · ${d.store}, ${d.city}${d.otd ? `\n  ${d.otd}` : ""}\n  ${d.href}`),
      `${s.stopLabel}: ${s.stopUrl}`,
      "",
    ]),
    FOOT_21,
    `Unsubscribe from all ${brand.name} email: ${o.unsubscribeAllUrl}`,
  ].join("\n");

  return { subject, html, text };
}

// ---------------- price drop ----------------
export type PriceDrop = {
  item: string; // "eighth of flower"
  store: string;
  city: string;
  product: string; // "Brand Strain 3.5g"
  was: string; // "$31.20"
  now: string; // "$27.41"
  shelf: string; // "$21.00"
  checked: string; // "Sun 7:12 AM"
  menuUrl: string | null; // the store's own menu
  pageUrl: string; // absolute, with utm
  stopUrl: string;
};

export function renderPriceDropEmail(o: { drops: PriceDrop[]; unsubscribeAllUrl: string; dayLabel: string }): { subject: string; html: string; text: string } {
  const first = o.drops[0];
  const subject =
    o.drops.length === 1
      ? `Price drop: the ${first.item} at ${first.store} is now ${first.now} out the door`.slice(0, 120)
      : `${o.drops.length} prices you're watching dropped`;
  const row = (d: PriceDrop) => `
    <tr><td style="padding:14px 0;border-top:1px solid ${C.line}">
      <div style="font-size:13px;color:${C.muted}">${esc(d.store)} · ${esc(d.city)} · cheapest ${esc(d.item)}</div>
      <div style="font-size:15px;font-weight:700;line-height:1.35;margin-top:3px">${esc(d.product)}</div>
      <div style="margin-top:6px;font-size:15px"><span style="font-family:'IBM Plex Mono',Menlo,monospace;font-weight:700;font-size:20px;color:${C.ink}">${esc(d.now)}</span> <span style="color:${C.muted};text-decoration:line-through;margin-left:6px">${esc(d.was)}</span> <span style="color:${C.body};font-size:13px">out the door (${esc(d.shelf)} on the shelf + tax)</span></div>
      <div style="font-size:12px;color:${C.muted};margin-top:4px">Read from ${d.menuUrl ? `<a href="${d.menuUrl}" style="color:${C.muted}">the store's own menu</a>` : "the store's own menu"} ${esc(d.checked)} Central.</div>
      <div style="font-size:13px;margin-top:6px"><a href="${d.pageUrl}" style="color:${C.green};font-weight:600;text-decoration:none">See today's prices &rarr;</a></div>
    </td></tr>`;
  const stops = o.drops.map((d) => `<a href="${d.stopUrl}" style="color:${C.muted}">Stop watching the ${esc(d.item)} at ${esc(d.store)}</a>`).join(" · ");
  const html = shell({
    eyebrow: `${brand.name} · ${o.dayLabel}`,
    title: o.drops.length === 1 ? "It dropped." : "A few prices dropped.",
    art: "drop.png",
    lede: "Menu prices change during the day, so check the store's menu before you go. The counter has the final word.",
    body: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${o.drops.map(row).join("")}</table>`,
    footer: `${FOOT_21}<br><br>You asked us to watch these prices at puffprice.com. ${stops} · <a href="${o.unsubscribeAllUrl}" style="color:${C.muted}">Unsubscribe from all ${brand.name} email</a>`,
  });
  const text = [
    `${brand.name} · ${o.dayLabel}`,
    "",
    ...o.drops.flatMap((d) => [
      `${d.store}, ${d.city}: cheapest ${d.item} is now ${d.now} out the door (was ${d.was}; ${d.shelf} on the shelf + tax).`,
      `  ${d.product}. Read from the store's own menu ${d.checked} Central.${d.menuUrl ? ` ${d.menuUrl}` : ""}`,
      `  ${d.pageUrl}`,
      `  Stop watching this: ${d.stopUrl}`,
      "",
    ]),
    "Menu prices change during the day; check before you go.",
    FOOT_21,
    `Unsubscribe from all ${brand.name} email: ${o.unsubscribeAllUrl}`,
  ].join("\n");
  return { subject, html, text };
}

// ---------------- law changes ----------------
export type LawEmailItem = { headline: string; body: string; sourceName: string; sourceUrl: string; pageUrl: string; effective: boolean };

export function renderLawEmail(o: { items: LawEmailItem[]; stopUrl: string; unsubscribeAllUrl: string; dayLabel: string; hubUrl: string }): { subject: string; html: string; text: string } {
  const first = o.items[0];
  const subject =
    o.items.length === 1
      ? first.effective ? `Takes effect today: ${first.headline}` : `Illinois cannabis law: ${first.headline}`
      : `${o.items.length} Illinois cannabis law changes`;
  const blocks = o.items
    .map(
      (i) => `
    <div style="padding:14px 0;border-bottom:1px solid ${C.line}">
      ${i.effective ? `<div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${C.green};margin-bottom:4px">Takes effect today</div>` : ""}
      <div style="font-size:17px;font-weight:700;line-height:1.3;color:${C.ink}">${esc(i.headline)}</div>
      <p style="font-size:14px;line-height:1.6;color:${C.body};margin:6px 0 8px">${esc(i.body)}</p>
      <div style="font-size:13px"><a href="${esc(i.pageUrl)}" style="color:${C.green};font-weight:600">What it means here</a> <span style="color:${C.muted}">· Source: <a href="${esc(i.sourceUrl)}" style="color:${C.muted}">${esc(i.sourceName)}</a></span></div>
    </div>`
    )
    .join("");
  const body = `${blocks}
    <p style="font-size:13px;color:${C.muted};line-height:1.55;margin:18px 0 0">Every change we track, with sources: <a href="${esc(o.hubUrl)}" style="color:${C.green}">${esc(o.hubUrl.replace(/^https?:\/\//, ""))}</a>. Not legal advice.</p>
    <p style="font-size:12px;color:${C.muted};margin:14px 0 0"><a href="${esc(o.stopUrl)}" style="color:${C.muted}">Stop law emails</a> · <a href="${esc(o.unsubscribeAllUrl)}" style="color:${C.muted}">Unsubscribe from everything</a></p>`;
  const html = shell({
    eyebrow: `${brand.name} · law watch · ${o.dayLabel}`,
    title: o.items.length === 1 ? (first.effective ? "It takes effect today." : "The law changed.") : "The law changed.",
    lede: "You asked us to tell you when Illinois cannabis law changes. Here's what's new, in plain words.",
    body,
    footer: "For adults 21 and over. Not legal advice. PuffPrice is independent: nobody pays us to rank.",
  });
  const text = [
    "You asked PuffPrice to tell you when Illinois cannabis law changes.",
    "",
    ...o.items.flatMap((i) => [`${i.effective ? "TAKES EFFECT TODAY: " : ""}${i.headline}`, i.body, `What it means here: ${i.pageUrl}`, `Source: ${i.sourceName} ${i.sourceUrl}`, ""]),
    `Every change we track: ${o.hubUrl}`,
    `Stop law emails: ${o.stopUrl}`,
    `Unsubscribe from everything: ${o.unsubscribeAllUrl}`,
    "",
    "For adults 21 and over. Not legal advice.",
  ].join("\n");
  return { subject, html, text };
}
