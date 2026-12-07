"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import type { OrderLineItem, OrderStatus, PaymentMethod } from "@/lib/db";
import { useCurrency } from "./CurrencyProvider";
import { contactLinks } from "@/data/site";
import { cn } from "@/lib/cn";

export type TrackedOrder = {
  id: string;
  status: OrderStatus;
  amount: number;
  paymentMethod: PaymentMethod;
  createdAt: string;
  customerFirstName: string;
  emailSent: boolean;
  items: OrderLineItem[];
};

const STEPS: { key: Exclude<OrderStatus, "cancelled">; label: string; desc: string }[] = [
  { key: "pending", label: "Order Received", desc: "Awaiting boutique verification" },
  { key: "confirmed", label: "Confirmed", desc: "Fragrances reserved & wrapped" },
  { key: "shipped", label: "Dispatched", desc: "In transit with courier" },
  { key: "delivered", label: "Delivered", desc: "Arrived at your doorstep" },
];

const STATUS_INDEX: Record<OrderStatus, number> = {
  pending: 0,
  confirmed: 1,
  shipped: 2,
  delivered: 3,
  cancelled: -1,
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function OrderTracker({
  initialQuery = "",
  initialOrder = null,
  initialError = "",
}: {
  initialQuery?: string;
  initialOrder?: TrackedOrder | null;
  initialError?: string;
}) {
  const { formatPrice } = useCurrency();
  const [query, setQuery] = useState(initialQuery);
  const [order, setOrder] = useState<TrackedOrder | null>(initialOrder);
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim().toUpperCase();
    if (!cleaned) {
      setError("Please enter your Order Reference (e.g. TOP-...).");
      setOrder(null);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/orders/track?id=${encodeURIComponent(cleaned)}`);
      const data = (await res.json()) as {
        success: boolean;
        order?: TrackedOrder;
        error?: string;
      };
      if (!res.ok || !data.success || !data.order) {
        setOrder(null);
        setError(data.error || "Order not found.");
      } else {
        setOrder(data.order);
        setQuery(data.order.id);
        window.history.replaceState(
          null,
          "",
          `/track-order?id=${encodeURIComponent(data.order.id)}`
        );
      }
    } catch {
      setError("Unable to reach tracking service. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const activeIdx = order ? STATUS_INDEX[order.status] : -1;

  return (
    <div className="mx-auto max-w-4xl">
      <form
        onSubmit={handleTrack}
        className="glass rounded-[26px] border border-gold-300/25 p-5 shadow-deep sm:p-7"
      >
        <label
          htmlFor="track-order-id"
          className="mb-2 block text-[11px] font-bold tracking-[0.26em] text-gold-300 uppercase"
        >
          Enter Order Reference
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="track-order-id"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. TOP-MXC9R5F038"
            className="flex-1 rounded-full border border-white/15 bg-ocean-950/70 px-5 py-3.5 font-mono text-sm tracking-wider text-pearl uppercase placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-mist/50 outline-none transition focus:border-gold-300/70"
          />
          <button
            type="submit"
            disabled={loading}
            className="button-gold hover:button-gold-hover rounded-full px-8 py-3.5 text-xs font-bold tracking-[0.16em] uppercase disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Checking…" : "Track Order"}
          </button>
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200">
            {error}
          </p>
        )}
      </form>

      {order && (
        <div className="glass mt-8 overflow-hidden rounded-[28px] border border-gold-300/30 shadow-deep">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-ocean-950/60 px-6 py-5 sm:px-8">
            <div>
              <p className="text-[10px] font-bold tracking-[0.26em] text-gold-300 uppercase">
                Order Reference
              </p>
              <p className="mt-1 font-mono text-xl font-semibold tracking-wider text-pearl">
                {order.id}
              </p>
              <p className="mt-1 text-xs text-mist">
                Placed on {formatDate(order.createdAt)} · For {order.customerFirstName}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full border border-white/15 bg-ocean-950/70 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.14em] text-mist uppercase">
                {order.paymentMethod === "cod" ? "Cash on Delivery" : "Card Payment"}
              </span>
              <span
                className={cn(
                  "rounded-full border px-4 py-1.5 text-[11px] font-bold tracking-[0.16em] uppercase",
                  order.status === "cancelled"
                    ? "border-red-400/40 bg-red-400/15 text-red-200"
                    : order.status === "delivered"
                      ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-200"
                      : "border-gold-300/40 bg-gold-300/15 text-gold-200"
                )}
              >
                {order.status}
              </span>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {order.status === "cancelled" ? (
              <div className="mb-8 rounded-2xl border border-red-400/30 bg-red-400/10 p-5 text-sm text-red-200">
                This order has been cancelled. If you have questions or need assistance, please reach out on WhatsApp.
              </div>
            ) : (
              <div className="mb-8 grid gap-4 sm:grid-cols-4">
                {STEPS.map((s, i) => {
                  const done = i <= activeIdx;
                  const current = i === activeIdx;
                  return (
                    <div
                      key={s.key}
                      className={cn(
                        "rounded-2xl border p-4 transition-all",
                        current
                          ? "border-gold-300/60 bg-gold-300/10 shadow-gold"
                          : done
                            ? "border-emerald-400/35 bg-emerald-400/10"
                            : "border-white/10 bg-ocean-950/40 opacity-60"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold text-gold-300">
                          0{i + 1}
                        </span>
                        <span
                          className={cn(
                            "h-2.5 w-2.5 rounded-full",
                            current
                              ? "bg-gold-300 animate-pulse"
                              : done
                                ? "bg-emerald-300"
                                : "bg-white/20"
                          )}
                        />
                      </div>
                      <p className="mt-3 font-serif text-base font-semibold text-pearl">
                        {s.label}
                      </p>
                      <p className="mt-1 text-xs text-mist">{s.desc}</p>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="hairline-gold mb-6" />

            <h2 className="mb-4 text-[11px] font-bold tracking-[0.24em] text-gold-300 uppercase">
              Items in Your Order
            </h2>

            <ul className="space-y-3">
              {order.items.map((item, idx) => (
                <li
                  key={`${item.itemId}-${idx}`}
                  className="flex items-center gap-4 rounded-2xl border border-white/10 bg-ocean-950/50 p-3.5"
                >
                  <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-gold-300/25 bg-ocean-950">
                    <Image
                      src={item.image ?? "/images/studio-crystal-clear.jpg"}
                      alt={item.itemName}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-base font-semibold text-pearl">
                      {item.itemName}
                    </p>
                    <p className="text-xs text-mist">
                      {item.size ?? "Eau de Parfum"} · Qty {item.quantity}
                    </p>
                  </div>
                  <p className="font-serif text-base font-semibold text-gold-gradient">
                    {formatPrice(item.itemPrice * item.quantity)}
                  </p>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
              <div>
                <p className="text-[11px] font-bold tracking-[0.2em] text-mist uppercase">
                  Order Total
                </p>
                <p className="mt-1 font-serif text-2xl font-semibold text-gold-gradient">
                  {formatPrice(order.amount)}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <a
                  href={contactLinks.whatsapp(
                    `Hello The Ocean Perfumes! I am checking on my order *${order.id}*.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button-gold hover:button-gold-hover rounded-full px-6 py-3 text-xs font-bold tracking-[0.14em] uppercase"
                >
                  WhatsApp Support
                </a>
                <Link
                  href="/collection"
                  className="button-ghost hover:button-ghost-hover rounded-full px-6 py-3 text-xs font-bold tracking-[0.14em] uppercase"
                >
                  Shop Collection
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
