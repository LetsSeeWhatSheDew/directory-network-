// /savings: what the shopper has saved with deals they marked "I used this
// deal" on a deal page. Kept in this browser only (lib/savingsLog.ts), so
// the page is personal and not for search. Replaced the old calculator
// (Dec 12, 2026), whose "you're overpaying by $X" figures came from made-up
// averages rather than anything we measured.
import type { Metadata } from "next";
import { Band } from "../components/gold/Kit";
import SavingsLog from "./SavingsLog";
import { brand } from "@/lib/brand";

export const metadata: Metadata = {
  title: "My savings",
  description: "Deals you marked as used on PuffPrice, added up. Kept on your phone only.",
  alternates: { canonical: `${brand.url}/savings` },
  robots: { index: false, follow: true },
};

export default function SavingsPage() {
  return (
    <>
      <Band spot="coins" eyebrow="On this phone" title="My" italic="savings" sub="Deals you told us you used, added up. Tap “Add it to my savings” on any deal page after you buy." />
      <main className="g-page">
        <div className="g-wrap">
          <SavingsLog />
        </div>
      </main>
    </>
  );
}
