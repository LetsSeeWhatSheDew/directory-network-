// Single source of truth for brand strings.
// Import from here instead of hardcoding; cascades to titles, OG tags, footer, etc.

export const brand = {
  name: "PuffPrice",
  tagline: "Real deals. Right now. Near you.",
  headline: "Best Bud For Your Buck$ — Low Prices. High Times.",
  domain: "www.puffprice.com",
  url: "https://www.puffprice.com",
  supportEmail: "hi@puffprice.com",
  social: {
    twitter: "@puffprice",
  },
  // How deal cards carry the store's own branding (Nov 29, Matthew chose "tint").
  // "tint": our green card + the store's colour as a top stripe + a faint logo watermark.
  // "full": the card filled with the store's colour (mock-up approved as a later option).
  // Back to "tint" Dec 27, 2026 (Matthew: "I want their logos back the way that we had them").
  // "mark" (Dec 27, 2026 option): our own Gold Leaf card for every store,
  //   no store colours or watermarks; the store's logo as a small gold mark beside its
  //   name on deal cards. Store lists and tiles keep each store's own full-colour logo.
  //   Matthew asked for the site to look "more coherent/fluid/branded"; "tint" is one word away.
  // Change this one word to switch every deal card on the site.
  storeCardStyle: "tint" as "tint" | "full" | "mark",
  // The Puff Price (renamed from "Out-the-Door Price" Dec 29, 2026; Matthew:
  // "what if we just call it 'Puff Price'" + "All five today"). Every tax-in
  // number on the site wears the same tag (OtdTag in app/components/gold/Kit.tsx).
  // hub = the three ways to use it; href = how it works (the old /out-the-door).
  // Rename here and it changes everywhere. Code keeps the old "otd" names.
  otd: {
    name: "Puff Price",
    tag: "Your Puff Price",
    promise: "What you'll actually pay at the register, tax in.",
    href: "/out-the-door",
    hub: "/puff-price",
  },
  description:
    "Central Illinois cannabis deal finder. Live dispensary deals across Peoria, Bloomington-Normal, Champaign-Urbana, Springfield, and the rest of Central IL — all in one place.",
} as const;

export type Brand = typeof brand;
