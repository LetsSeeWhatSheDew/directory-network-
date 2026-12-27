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
  // The Out-the-Door Price as a named PuffPrice feature (Dec 27, 2026; Matthew:
  // "make this feel like a feature that we're providing"). Every tax-in number on
  // the site wears the same tag (OtdTag in app/components/gold/Kit.tsx) and links
  // back to its home page. Rename here and it changes everywhere.
  otd: {
    name: "Out-the-Door Price",
    tag: "Out the door",
    promise: "What you actually pay at the counter, tax in.",
    href: "/out-the-door",
  },
  description:
    "Central Illinois cannabis deal finder. Live dispensary deals across Peoria, Bloomington-Normal, Champaign-Urbana, Springfield, and the rest of Central IL — all in one place.",
} as const;

export type Brand = typeof brand;
