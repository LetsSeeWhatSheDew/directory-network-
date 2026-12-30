import { Band } from "../components/gold/Kit";

import { brand } from "@/lib/brand";
const OG_DESC =
  "Cannabis deal finder for Central Illinois, checked on the stores' own sites daily. Independent: nobody pays us to rank.";
const OG_IMAGE = "https://www.puffprice.com/og-image.png";

export const metadata = {
  alternates: { canonical: `${brand.url}/about` },
  title: "About PuffPrice — Built in Peoria, Illinois",
  description: OG_DESC,
  openGraph: {
    title: "About PuffPrice — Built in Peoria, Illinois",
    description: OG_DESC,
    url: "https://www.puffprice.com/about",
    siteName: "PuffPrice",
    images: [{ url: OG_IMAGE, width: 1200, height: 630 }],
    locale: "en_US",
    type: "website" as const,
  },
  twitter: {
    card: "summary_large_image" as const,
    title: "About PuffPrice",
    description: OG_DESC,
    images: [OG_IMAGE],
  },
};

export default function AboutPage() {
  return (
    <>
      <style>{`
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:var(--font-body);color:var(--pp-ink);min-height:100vh}
        .wrap{max-width:680px;margin:0 auto;padding:48px 28px 64px}
        .eyebrow{font-size:.7rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--pp-signal);font-family:var(--font-body);margin-bottom:14px}
        h1{
          font-family:var(--font-breath);
          font-size:clamp(2rem,4.5vw,3rem);font-weight:700;
          letter-spacing:-.04em;line-height:1.1;margin-bottom:32px;color:var(--pp-ink)
        }
        p{
          font-family:var(--font-body);
          font-size:1.0625rem;line-height:1.7;margin-bottom:22px;color:var(--pp-body)
        }
        p:last-of-type{margin-bottom:32px}
        .contact{
          margin-top:48px;padding-top:24px;border-top:1px solid var(--pp-border);
          font-family:var(--font-body);
          font-size:.92rem;color:var(--pp-muted)
        }
        .contact a{color:var(--pp-signal);text-decoration:none;font-weight:600}
        .contact a:hover{text-decoration:underline}
        .built{
          margin-top:48px;
          font-family:var(--font-body);
          font-size:.85rem;color:var(--pp-muted);text-align:center
        }
        @media(max-width:600px){.wrap{padding:48px 20px 40px}.nav{padding:12px 16px}}
      `}</style>

      <Band spot="thumb" eyebrow="About" title="We built the thing" italic="we wished existed." />

      <main className="wrap">

        <p>
          PuffPrice tells you where to find the best cannabis deal near you
          in Central Illinois. That&apos;s the whole job.
        </p>

        <p>
          It exists because finding the best price around here meant opening
          six dispensary websites, adding Illinois tax in your head, and
          hoping the deal was still running when you got there. We wanted one
          place that answers what&apos;s actually 20% off in Peoria today,
          and what it costs at the register.
        </p>

        <p>
          So we built a smaller thing that does one thing better. Direct from
          the dispensary&apos;s own website. Verified daily. Honest about
          what we know and what we don&apos;t. No paid placement, no
          national-aggregator inventory passed off as real coverage, and we
          don&apos;t resell menus or product feeds: stores pay only for a
          private report on how their own prices and deals compare nearby.
        </p>

        <p>
          We start in Central Illinois — twelve cities across Peoria,
          Bloomington-Normal, Champaign-Urbana, Springfield, and the
          small-city belt between them. Nine of them have licensed
          dispensaries today. We list every licensed store in those nine and
          check each one&apos;s own site for deals daily; shelf prices come
          from the menus we can read, and every price page says how many. Real
          coverage in a few towns beats fake coverage in a hundred. When we have a city locked,
          we&apos;ll add the next one. Not before.
        </p>

        <p>
          The model is plain. Shoppers never pay: every deal and every alert is
          free. Listings are free for dispensaries, forever. Stores can buy a
          market report on local pricing; nobody can buy a spot in the ranking.
          No sponsored placements. No selling your data. If the model breaks,
          we&apos;ll tell you and figure something else out.
        </p>

        <p>
          If you&apos;ve got a tip, a deal we missed, or a dispensary that
          should be listed, write to us. A real person reads every one.
        </p>

        <div className="contact">
          Tips, fixes, or a deal we missed?{" "}
          <a href="mailto:hi@puffprice.com">hi@puffprice.com</a>
        </div>

      </main>
    </>
  );
}
