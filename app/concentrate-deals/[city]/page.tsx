// /concentrate-deals/[city] — "concentrate deals in {city} today": live deals in one product
// category from each store's own site. Built by lib/answers.ts.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CENTRAL_IL_CITIES } from "../../../lib/constants/regions";
import { getAnswer } from "../../../lib/answers";
import AnswerView, { answerMetadata } from "../../components/AnswerView";

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return CENTRAL_IL_CITIES.map((c) => ({ city: c.slug }));
}

type Props = { params: Promise<{ city: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city } = await params;
  return answerMetadata(await getAnswer("concentrate-deals", city));
}

export default async function ConcentrateDealsCityPage({ params }: Props) {
  const { city } = await params;
  const a = await getAnswer("concentrate-deals", city);
  if (!a) notFound();
  return <AnswerView a={a} />;
}
