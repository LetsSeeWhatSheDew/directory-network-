// app/for-dispensaries/card/page.tsx — general printable card for shoppers
// (coffee shops, bulletin boards): QR to the PuffPrice homepage, tagged
// utm_source=counter_card. Print-only page; noindex.
import type { Metadata } from "next";
import CounterCard, { parseSize } from "../CounterCard";
import { qrSvg, counterCardUrl } from "../../../lib/qrSvg";

export const metadata: Metadata = {
  title: "Printable card: compare dispensary deals",
  robots: { index: false, follow: false },
};

export default async function GeneralCounterCard({
  searchParams,
}: {
  searchParams: Promise<{ size?: string | string[] }>;
}) {
  const sp = await searchParams;
  const size = parseSize(sp?.size);
  const url = counterCardUrl("/", "general");
  const svg = await qrSvg(url);
  return (
    <CounterCard
      size={size}
      svg={svg}
      url={url}
      store="Peoria · Bloomington-Normal · Champaign-Urbana · Springfield"
      headline="Compare dispensary deals across Central Illinois"
      smallPrint="PuffPrice is independent. We check dispensary deals on the stores' own websites; coverage varies by store. Confirm prices at the register. Free, no account. For adults 21 and over."
      screenTitle="A card for the bulletin board"
      screenText={<>For a private business that says yes, like a coffee shop counter or a break room. Illinois bars cannabis ads within 1,000 feet of a school, playground, recreation center, child care center, public park or public library, on public transit, and on public property (410 ILCS 705/55-20(b)), so check the spot first. The code opens today&apos;s Central Illinois deals, compared.</>}
      backHref="/for-dispensaries"
      backLabel="For dispensaries"
      sizeHref="/for-dispensaries/card"
    />
  );
}
