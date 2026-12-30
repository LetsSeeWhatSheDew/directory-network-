import Link from "next/link";
import ClaimForm from "./ClaimForm";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuYmp1Zm10bXJoZXhtZHJmdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3NzQ3MTksImV4cCI6MjA4MDM1MDcxOX0.-HzY9AayfTnAKAEwKNovWgFCxdYJkwEPptzR7DHj300";

async function getListing(slug: string) {
  try {
    const res = await fetch(
      // Scope to project_tag=green so a slug collision with another
      // project sharing master_listings can't be claimed via the
      // PuffPrice claim flow.
      `${SUPABASE_URL}/rest/v1/master_listings?select=slug,name,city&slug=eq.${encodeURIComponent(slug)}&project_tag=eq.green&is_active=eq.true&limit=1`,
      {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) && data[0] ? data[0] : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const listing = await getListing(slug);
  const name = listing?.name || slug;
  return {
    title: `Claim ${name}`,
    description: `Dispensary owner? Claim your PuffPrice listing for ${name} and take control of your deals.`,
    robots: { index: false, follow: true },
  };
}

export default async function ClaimPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const listing = await getListing(slug);
  const displayName = listing?.name || slug;
  const city = listing?.city || null;

  return (
    <>
      <style>{`
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:var(--font-body);color:var(--pp-body);min-height:100vh}
        .wrap{max-width:600px;margin:0 auto;padding:40px 20px}
        .eyebrow{font-size:.7rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--pp-signal);font-family:var(--font-body);margin-bottom:10px}
        h1{font-size:clamp(1.6rem,4vw,2.2rem);font-weight:700;letter-spacing:-.03em;line-height:1.1;margin-bottom:6px}
        .claim-why{margin:-12px 0 22px;font-size:.95rem;line-height:1.5;color:var(--pp-ink);max-width:60ch}
        .city{font-size:.88rem;color:var(--pp-muted);font-family:var(--font-body);margin-bottom:24px}
      `}</style>


      <div className="wrap">
        <div className="eyebrow">Claim listing</div>
        <h1>Claim {displayName}</h1>
        <div className="city">{city ? `${city}, IL` : "Illinois"}</div>
        <p className="claim-why">We check that you work for this store, then email your free, private market report link. No card, no commitment.</p>
        <ClaimForm slug={slug} />
      </div>
    </>
  );
}
