// /illinois-medical-card-calculator — a year of cannabis tax at adult-use
// rates vs Illinois's medical rate, minus the registry card fee. Every figure
// comes from lib/medicalCard.ts (official sources, dated) and lib/taxRates.ts.
// Tax comparison only: no health claims, no advice on qualifying or applying.
import type { Metadata } from "next";
import Link from "next/link";
import GuideShell from "../components/GuideShell";
import { brand } from "../../lib/brand";
import { GUIDE_EXTRA_CSS, GUIDE_CRUMBS, FaqBlock, type Faq } from "../guides/GuideParts";
import { CARD_FEES, FACTS_CHECKED, MEDICAL_SALES_RATE, SOURCES, fmtChecked, yearlyComparison, type Source } from "../../lib/medicalCard";
import { STATE_EXCISE_RATES, TAX_RATES_LAST_UPDATED, findCityRates, formatUsd } from "../../lib/taxRates";
import MedicalCalculator from "./MedicalCalculator";

const URL = `${brand.url}/illinois-medical-card-calculator`;
const TITLE = "Medical card calculator";
const CHECKED = fmtChecked(FACTS_CHECKED);

export const metadata: Metadata = {
  title: "Illinois Medical Cannabis Card Calculator: Yearly Tax, Adult-Use vs Medical",
  description:
    "Put in what you spend a month and see a year of Illinois cannabis tax at adult-use rates vs the 1% medical rate, minus the IDPH card fee. Every figure cited to the state.",
  alternates: { canonical: URL },
};

const pct = (n: number) => `${Math.round(n * 100)}%`;

function Cite({ s }: { s: Source }) {
  return (
    <span className="gp-src">
      {" "}(<a href={s.href} rel="nofollow noopener" target="_blank">{s.label.replace(/^Illinois Department of Revenue/, "IDOR").replace(/^Illinois Department of Public Health/, "IDPH")}</a>, checked {fmtChecked(s.checked)})
    </span>
  );
}

export default function MedicalCardCalculatorPage() {
  const peoria = findCityRates("peoria");
  const ex = peoria ? yearlyComparison(100, "flower", peoria) : null;

  const faqs: Faq[] = [
    {
      q: "What tax do Illinois medical cannabis patients pay?",
      a: `The Illinois Department of Revenue says medical cannabis is taxed at the qualifying-drug sales tax rate, which is the ${pct(MEDICAL_SALES_RATE)} state rate, and that the cannabis purchaser excise tax (${pct(STATE_EXCISE_RATES.flower)} to ${pct(STATE_EXCISE_RATES.concentrate)}) and city and county cannabis taxes don't apply to it. Checked ${CHECKED}.`,
    },
    {
      q: "How much is an Illinois medical cannabis card?",
      a: `IDPH lists $${CARD_FEES.regular[1]} for 1 year, $${CARD_FEES.regular[2]} for 2 years or $${CARD_FEES.regular[3]} for 3 years, and a reduced fee of $${CARD_FEES.reduced[1]}, $${CARD_FEES.reduced[2]} or $${CARD_FEES.reduced[3]}. The health care professional's visit is separate and not set by the state. Checked ${CHECKED}.`,
    },
    {
      q: "Who can get an Illinois medical cannabis card?",
      a: "In general terms, IDPH issues registry cards to Illinois residents with one of the conditions on its debilitating conditions list, certified by a health care professional (veterans in VA care can send VA records instead). Patients under 18 register with a designated caregiver. Only IDPH and a certifying professional can say whether a particular person qualifies; see IDPH's own pages.",
    },
  ];

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Illinois medical cannabis card calculator",
      url: URL,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Any",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      dateModified: FACTS_CHECKED,
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ];

  return (
    <GuideShell
      crumbs={GUIDE_CRUMBS}
      eyebrow={`Tax · medical vs adult-use · checked ${CHECKED}`}
      title={TITLE}
      lede={<>What you spend a month, turned into a year of Illinois cannabis tax at adult-use rates and at the medical rate, minus what the card costs. A tax comparison only, for Central Illinois stores.</>}
      jsonLd={jsonLd}
    >
      <style>{GUIDE_EXTRA_CSS}</style>
      <MedicalCalculator />
      <p className="gp-note">
        Not counted: the health care professional&apos;s visit (the state doesn&apos;t set it), and any difference in shelf prices between medical and adult-use menus.
        {ex && <> Example: $100 a month of flower in Peoria is {formatUsd(ex.adultUseTax)} a year in tax at adult-use rates and {formatUsd(ex.medicalTax)} at the medical rate.</>}
      </p>

      <h2 className="gp-h2">The numbers, and where they come from</h2>
      <ul className="gp-ul">
        <li>
          <b>Medical tax: {pct(MEDICAL_SALES_RATE)}.</b> Medical cannabis is taxed at the qualifying-drug sales tax rate, the {pct(MEDICAL_SALES_RATE)} state
          rate, and is generally exempt from local sales taxes<Cite s={SOURCES.idorFaq} />. The state&apos;s own rate tables list a 1.000% qualifying-drug rate at
          every address in all nine Central Illinois towns with dispensaries<Cite s={SOURCES.idorRateFiles} />.
        </li>
        <li>
          <b>No cannabis excise or city and county cannabis tax on medical.</b> The purchaser excise ({pct(STATE_EXCISE_RATES.flower)} flower,{" "}
          {pct(STATE_EXCISE_RATES.edible)} edibles, {pct(STATE_EXCISE_RATES.concentrate)} vapes and concentrates) isn&apos;t imposed on medical cannabis, and
          since Sept 10, 2026 that also covers a registered patient&apos;s purchases from a dispensary licensed to serve medical patients. Local cannabis
          taxes don&apos;t apply to medical either<Cite s={SOURCES.idorCannabis} />.
        </li>
        <li>
          <b>Adult-use tax</b> is the excise plus state and local sales tax and the county and city cannabis taxes, from the same rate table as
          our <Link href="/illinois-cannabis-tax-calculator">tax calculator</Link> (rates checked {fmtChecked(TAX_RATES_LAST_UPDATED)} against IDOR; see{" "}
          <Link href="/illinois-cannabis-tax">how it stacks</Link>).
        </li>
        <li>
          <b>The card:</b> ${CARD_FEES.regular[1]} for 1 year, ${CARD_FEES.regular[2]} for 2, ${CARD_FEES.regular[3]} for 3; reduced fee{" "}
          {`$${CARD_FEES.reduced[1]} / $${CARD_FEES.reduced[2]} / $${CARD_FEES.reduced[3]}`}<Cite s={SOURCES.idphFees} />. IDPH lists the reduced fee for
          veterans with an honorable or general discharge who are eligible for VA services<Cite s={SOURCES.idphVeterans} />. The calculator spreads the fee
          evenly over the term.
        </li>
      </ul>

      <h2 className="gp-h2">Who the card is for, in general terms</h2>
      <p className="gp-p">
        IDPH issues registry cards to Illinois residents who meet the program&apos;s requirements, including having one of the conditions on its list
        <Cite s={SOURCES.idphProgram} />. The list is on <a href={SOURCES.idphConditions.href} rel="nofollow noopener" target="_blank">IDPH&apos;s debilitating
        conditions page</a> (last updated Aug 14, 2026). A health care professional certifies the condition; veterans in VA care can send 12 months of VA
        records instead<Cite s={SOURCES.idphVeterans} />. Patients under 18 register with a designated caregiver<Cite s={SOURCES.idphMinors} />.
      </p>
      <p className="gp-p">
        {brand.name} doesn&apos;t give medical advice or advice on whether you qualify. Only a certifying health care professional and IDPH decide that.
        Start at the state&apos;s own page: <a href={SOURCES.idphProgram.href} rel="nofollow noopener" target="_blank">IDPH Medical Cannabis Patient Program</a>.
        For how applying works and which Central Illinois stores serve medical patients, see our <Link href="/guides/illinois-medical-cannabis-card-2026">medical card guide</Link> and{" "}
        <Link href="/medical">medical dispensaries</Link>.
      </p>

      <FaqBlock faqs={faqs} />

      <h2 className="gp-h2">Sources</h2>
      <p className="gp-note">Every page below was opened and read on {CHECKED}. Rates and fees change; if something here looks out of date, tell us at {brand.supportEmail}.</p>
      <ul className="gp-srcs">
        {Object.values(SOURCES).map((s) => (
          <li key={s.href}>
            <a href={s.href} rel="nofollow noopener" target="_blank">{s.label}</a>, checked {fmtChecked(s.checked)}. {s.note}
          </li>
        ))}
      </ul>
      <p className="gp-note">For adults 21 and over, and registered patients. Tax figures are estimates from published rates; your receipt is the final word.</p>
    </GuideShell>
  );
}
