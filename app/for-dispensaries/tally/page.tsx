// app/for-dispensaries/tally/page.tsx — the two-week "Did you find us through
// Puff Price?" tally sheet for a store's staff (round 8, Dec 29, 2026: GPT-1's
// field test, all four agreed). Ink on white, one letter page; noindex.
// Pairs with the store's private report, which counts taps to its menu,
// directions and phone: taps show intent, the tally shows who walked in.
import type { Metadata } from "next";
import Link from "next/link";
import PrintButton from "../../components/PrintButton";

export const metadata: Metadata = {
  title: "Two-week tally sheet for dispensary staff",
  robots: { index: false, follow: false },
};

const DAYS = Array.from({ length: 14 }, (_, i) => i + 1);

const CSS = `
.ts-root{min-height:100vh;padding:16px 16px 48px;font-family:var(--font-body);color:var(--pp-ink)}
.ts-screen{max-width:760px;margin:0 auto 20px}
.ts-screen .back{font-size:.85rem;color:var(--pp-muted);text-decoration:none}
.ts-screen h1{font-size:clamp(1.5rem,5vw,2.1rem);line-height:1.1;margin:8px 0 6px}
.ts-screen p{color:var(--pp-body);line-height:1.5;margin:0 0 12px;max-width:62ch}
.ts-sheet{width:7.5in;max-width:100%;margin:0 auto;padding:.35in;box-sizing:border-box;background:var(--pp-print-paper);color:var(--pp-print-ink);box-shadow:0 1px 0 var(--pp-border),0 8px 30px rgba(0,0,0,.08)}
.ts-sheet h2{font-size:18pt;line-height:1.15;margin:0 0 4pt}
.ts-sheet .ts-q{font-size:13pt;font-weight:700;margin:8pt 0 2pt}
.ts-sheet .ts-how{font-size:9.5pt;line-height:1.4;margin:0 0 10pt;color:var(--pp-print-muted)}
.ts-sheet table{width:100%;border-collapse:collapse;font-size:10pt}
.ts-sheet th,.ts-sheet td{border:1px solid var(--pp-print-rule);padding:6pt 6pt;text-align:left;vertical-align:top}
.ts-sheet th{font-size:8.5pt;text-transform:uppercase;letter-spacing:.06em}
.ts-sheet td.n{width:.45in;text-align:center;font-weight:700}
.ts-sheet td.d{width:1.1in}
.ts-sheet .ts-total td{font-weight:700}
.ts-sheet .ts-foot{font-size:8pt;line-height:1.35;color:var(--pp-print-muted);margin-top:8pt}
@page{size:letter portrait;margin:.4in .5in}
@media print{
  html,body{background:var(--pp-print-paper) !important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body > *:not(.ts-root){display:none !important}
  .ts-root{padding:0;min-height:0}
  .ts-screen{display:none !important}
  .ts-sheet{box-shadow:none;width:auto;padding:0}
}
`;

export default function TallySheet() {
  return (
    <div className="ts-root">
      <style>{CSS}</style>
      <div className="ts-screen">
        <Link href="/for-dispensaries" className="back">← For dispensaries</Link>
        <h1>Two-week tally sheet</h1>
        <p>
          Puff Price tracks taps from our site to your menu, directions and phone, and shows them in your free
          report. A tap shows interest; it doesn&apos;t prove someone visited or bought anything. This sheet helps measure
          shopper referrals: your staff ask one question and keep a tally for two weeks. At the end we show your
          staff&apos;s tally beside the taps Puff Price counted separately. We don&apos;t check or match individual customers.
        </p>
        <p>Print one sheet and keep it behind the register, for staff. It takes a few seconds a customer, and you can stop any time.</p>
        <p>Before you start, ask your compliance contact whether this needs the state&apos;s three-business-day notice for third-party vendors (68 Ill. Adm. Code 1291.335).</p>
        <PrintButton label="Print tally sheet" />
      </div>
      <div className="ts-sheet">
        <h2>Did you find us through Puff Price?</h2>
        <p className="ts-q">Ask at checkout. One tick per customer asked.</p>
        <p className="ts-how">
          Tick &ldquo;Asked&rdquo; for every customer you ask, and &ldquo;Yes&rdquo; only when they answer yes to the question
          above. Don&apos;t count anyone twice. Skip it when the line is long; just tick who you asked.
        </p>
        <table>
          <thead>
            <tr>
              <th>Day</th>
              <th>Date</th>
              <th>Asked</th>
              <th>Yes, Puff Price</th>
              <th>Initials</th>
            </tr>
          </thead>
          <tbody>
            {DAYS.map((d) => (
              <tr key={d}>
                <td className="n">{d}</td>
                <td className="d">&nbsp;</td>
                <td>&nbsp;</td>
                <td>&nbsp;</td>
                <td style={{ width: "0.8in" }}>&nbsp;</td>
              </tr>
            ))}
            <tr className="ts-total">
              <td colSpan={2}>Two-week total</td>
              <td>&nbsp;</td>
              <td>&nbsp;</td>
              <td>&nbsp;</td>
            </tr>
          </tbody>
        </table>
        <p className="ts-foot">
          Store: ______________________________ &nbsp; Started: ____________ &nbsp; At the end, hand or send this sheet to your Puff Price contact.
          <br />
          Puff Price is independent: nobody pays to rank, and this tally never changes your place on the site. We don&apos;t ask for
          customer names or anything about what they bought. For adults 21 and over.
        </p>
      </div>
    </div>
  );
}
