"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import LocationAware from "../LocationAware";

/** Finds the visitor (GPS first, then IP) via LocationAware, which writes the
 *  pp_loc cookie. When the town it settles on differs from the one the server
 *  rendered with, re-render so the coupon is the best deal near *them*. */
export default function GoldLocate({ serverCity, serverGps = false }: { serverCity: string | null; serverGps?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const onResolved = (e: Event) => {
      const detail = (e as CustomEvent<{ city?: string; source?: string } | null>).detail;
      const city = detail?.city || null;
      // Also re-render when the phone's GPS point arrives for the same town,
      // so miles run from where the visitor is standing, not the town center.
      if (city && (city !== serverCity || (detail?.source === "gps" && !serverGps))) {
        try {
          window.dispatchEvent(new CustomEvent("cl:location-changed"));
        } catch {}
        router.refresh();
      }
    };
    window.addEventListener("cl:location-resolved", onResolved);
    return () => window.removeEventListener("cl:location-resolved", onResolved);
  }, [router, serverCity, serverGps]);
  return (
    <div className="g-locate">
      <LocationAware />
    </div>
  );
}
