"use client";

import Button from "./Button";
import PayButton from "./PayButton";
import { useCurrency } from "./CurrencyProvider";
import { useCart } from "./CartProvider";
import { contactLinks } from "../data/site";

export default function DetailOrderActions({
  product,
}: {
  product: {
    id: string;
    name: string;
    price: number;
    size: string;
    image: string;
  };
}) {
  const { formatPrice } = useCurrency();
  const { addItem } = useCart();

  const orderUrl = contactLinks.whatsapp(
    `Hello The Ocean Perfumes! I would like to order *${product.name}* (${product.size}) — ${formatPrice(
      product.price
    )}.`
  );

  return (
    <div className="flex flex-col gap-3.5">
      <button
        type="button"
        onClick={() => addItem(product)}
        className="button-gold hover:button-gold-hover w-full rounded-full py-4 text-sm font-bold tracking-[0.16em] uppercase cursor-pointer"
      >
        + Add to Shopping Bag — {formatPrice(product.price)}
      </button>
      <Button
        href={orderUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full py-4 text-sm"
        ariaLabel={`Order ${product.name} on WhatsApp`}
      >
        Order on WhatsApp
      </Button>
      <PayButton
        item={product}
        className="w-full py-4 text-sm"
        label={`Buy Now (${formatPrice(product.price)})`}
      />
      <div className="grid grid-cols-2 gap-3.5">
        <a
          href={contactLinks.tel}
          className="button-ghost hover:button-ghost-hover flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-[12px] font-bold tracking-[0.12em] uppercase"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Call Us
        </a>
        <a
          href={contactLinks.email}
          className="button-ghost hover:button-ghost-hover flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-[12px] font-bold tracking-[0.12em] uppercase"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="3" y="5" width="18" height="14" rx="3" />
            <path d="m4 7 8 6 8-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Email Us
        </a>
      </div>
    </div>
  );
}
