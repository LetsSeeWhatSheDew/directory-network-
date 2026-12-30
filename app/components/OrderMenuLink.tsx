// app/components/OrderMenuLink.tsx: "Order on their menu ↗" (Dec 29, 2026).
// Opens the store's own online menu (lib/orderLink.ts); PuffPrice never takes
// the order or the money. Each tap is counted as order_tap for that store,
// with where it came from and the size (TrackListener sends it).
import { orderHref, orderFrom, ORDER_LABEL, ORDER_TITLE } from "../../lib/orderLink";
import type { CheapestItem } from "../../lib/menuPrices";

type Props = {
  it: Pick<CheapestItem, "ref" | "sourceUrl" | "platform" | "listingSlug" | "storeName" | "product">;
  /** Where the link sits: compare, home, budget, store. */
  from: string;
  className?: string;
};

export default function OrderMenuLink({ it, from, className }: Props) {
  const href = orderHref(it);
  if (!href) return null;
  return (
    <a
      className={className ? `pp-order ${className}` : "pp-order"}
      href={href}
      target="_blank"
      rel="nofollow noopener"
      data-track="order_tap"
      data-track-slug={it.listingSlug}
      data-track-from={orderFrom(from, it.ref)}
      title={ORDER_TITLE(it.storeName, it.product.replace(/\s+/g, " ").trim())}
    >
      {ORDER_LABEL} ↗
    </a>
  );
}
