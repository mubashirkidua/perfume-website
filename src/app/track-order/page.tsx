import type { Metadata } from "next";
import Reveal from "@/components/Reveal";
import OrderTracker, { type TrackedOrder } from "@/components/OrderTracker";
import { getOrder } from "@/lib/db";

export const metadata: Metadata = {
  title: "Track Your Order",
  description:
    "Check live status and dispatch updates for your The Ocean Perfumes order.",
};

export const dynamic = "force-dynamic";

export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const rawId = (params.id ?? "").trim().toUpperCase();

  let initialOrder: TrackedOrder | null = null;
  let initialError = "";

  if (rawId) {
    const match = await getOrder(rawId);
    if (match) {
      initialOrder = {
        id: match.id,
        status: match.status,
        amount: match.amount,
        paymentMethod: match.paymentMethod,
        createdAt: match.createdAt,
        customerFirstName:
          match.customer.name.split(/\s+/)[0] || "Valued Customer",
        emailSent: Boolean(match.emailSent),
        items:
          match.items && match.items.length > 0
            ? match.items
            : [
                {
                  itemId: match.itemId,
                  itemName: match.itemName,
                  itemPrice: match.itemPrice,
                  quantity: match.quantity,
                  size: match.size,
                  image: match.image,
                },
              ],
      };
    } else {
      initialError = `No order found for reference "${rawId}".`;
    }
  }

  return (
    <div className="px-5 pb-28 pt-32 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <Reveal>
          <div className="mb-10 text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold-300/35 bg-ocean-950/60 px-4 py-1.5 text-[11px] font-bold tracking-[0.28em] text-gold-300 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-300" />
              Order Concierge
            </span>
            <h1 className="mt-5 font-serif text-4xl font-semibold text-pearl sm:text-5xl">
              Track Your <span className="text-gold-gradient">Parcel</span>
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-mist sm:text-base">
              Enter your order reference code from checkout or confirmation receipt to inspect live dispatch progress.
            </p>
          </div>
        </Reveal>

        <OrderTracker
          initialQuery={rawId}
          initialOrder={initialOrder}
          initialError={initialError}
        />
      </div>
    </div>
  );
}
