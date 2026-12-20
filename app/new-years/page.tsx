// app/new-years/page.tsx — the New Year's hub (lib/events.ts, components/EventHub).
// Real data only: before the day it shows any deal a store has posted that
// mentions New Year's, plus today's best deals; on the day, every live deal.
import type { Metadata } from "next";
import EventHub from "../components/EventHub";
import { brand } from "../../lib/brand";
import { eventById } from "../../lib/events";

export const revalidate = 3600;

const EV = eventById("new-years-2027")!;

export const metadata: Metadata = {
  title: "New Year's 2027 Dispensary Deals in Central Illinois",
  description:
    "New Year's Day is Friday, January 1, 2027. Any New Year's deal a Peoria, Bloomington-Normal, Champaign-Urbana, Pekin or Springfield dispensary posts on its own site, plus today's best deals. Check hours: some stores close on the 1st.",
  alternates: { canonical: `${brand.url}${EV.path}` },
};

export default function NewYearsPage() {
  return (
    <EventHub
      ev={EV}
      extraFaqs={[
        {
          q: "Do Central Illinois dispensaries run New Year's sales?",
          a: "Some do, usually posted a few days ahead on their own sites. When one shows up, it's listed on this page under \"Announced early\" after our next morning check. Until then the list below is today's best deals.",
        },
        {
          q: "Are dispensaries open on New Year's Day?",
          a: "Many are, often with shorter hours, and some close for the day. Check the store's hours on its PuffPrice page or call before you drive.",
        },
      ]}
    />
  );
}
