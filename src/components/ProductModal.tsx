"use client";

import { useEffect } from "react";
import Image from "next/image";
import { contactLinks, type Product } from "../data/site";
import Button from "./Button";
import PayButton from "./PayButton";
import { useCurrency } from "./CurrencyProvider";
import { useCart } from "./CartProvider";

function NoteGroup({ label, items }: { label: string; items: string[] }) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-bold tracking-[0.3em] text-gold-300 uppercase">
        {label}
      </p>
      <p className="text-sm leading-relaxed text-mist">
        {items.map((item) => (
          <span key={item} className="mr-2 inline-flex items-center gap-1.5">
            <span className="h-1 w-1 rounded-full bg-gold-400" />
            {item}
          </span>
        ))}
      </p>
    </div>
  );
}

export default function ProductModal({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const { formatPrice } = useCurrency();
  const { addItem } = useCart();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const orderUrl = contactLinks.whatsapp(
    `Hello The Ocean Perfumes! I would like to order *${product.name}* (${product.size}) — ${formatPrice(
      product.price
    )}.`
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} details`}
      onClick={onClose}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-ocean-950/80 p-3 backdrop-blur-xl animate-fade-in sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-deep relative flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] shadow-deep animate-rise"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Go back"
          className="absolute left-4 top-4 z-30 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-ocean-950/75 px-3.5 py-2 text-[11px] font-bold tracking-[0.14em] text-gold-200 uppercase backdrop-blur-md transition-all duration-300 hover:border-gold-300/70 hover:text-gold-300"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M11 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute right-4 top-4 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-ocean-950/75 text-gold-300 backdrop-blur-md transition-all duration-300 hover:rotate-90 hover:border-gold-300/70"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
          </svg>
        </button>

        <div className="grid overflow-y-auto md:grid-cols-2">
          <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[420px]">
            <Image
              src={product.image}
              alt={`${product.name} — ${product.size}`}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent to-ocean-900/40" />
          </div>

          <div className="flex flex-col gap-4 p-5 sm:p-7">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-gold-400/40 px-3 py-1 text-[10px] font-bold tracking-[0.26em] text-gold-300 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-300" />
              {product.tagline}
            </span>
            <h2 className="font-serif text-2xl font-semibold text-pearl sm:text-3xl">
              {product.name}
            </h2>
            <p className="text-sm leading-relaxed text-mist">
              {product.description}
            </p>

            <div className="flex items-end gap-3">
              <span className="font-serif text-2xl font-semibold text-gold-gradient sm:text-3xl">
                {formatPrice(product.price)}
              </span>
              <span className="pb-1 text-xs text-mist">{product.size}</span>
            </div>

            <div className="hairline-gold" />

            <div className="grid gap-3 sm:grid-cols-3">
              <NoteGroup label="Top Notes" items={product.notes.top} />
              <NoteGroup label="Heart Notes" items={product.notes.heart} />
              <NoteGroup label="Base Notes" items={product.notes.base} />
            </div>

            <div className="mt-1 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  addItem({
                    id: product.id,
                    name: product.name,
                    price: product.price,
                    size: product.size,
                    image: product.image,
                  });
                }}
                className="button-gold hover:button-gold-hover w-full rounded-full py-3 text-xs font-bold tracking-[0.16em] uppercase cursor-pointer"
              >
                + Add to Shopping Bag — {formatPrice(product.price)}
              </button>
              <Button
                href={orderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3"
                ariaLabel={`Order ${product.name} on WhatsApp`}
              >
                Order on WhatsApp
              </Button>
              <PayButton
                item={{
                  id: product.id,
                  name: product.name,
                  price: product.price,
                  size: product.size,
                  image: product.image,
                }}
                className="w-full py-3"
                label={`Pay ${formatPrice(product.price)} with Card`}
              />
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="button-ghost hover:button-ghost-hover flex items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[11px] font-bold tracking-[0.12em] uppercase"
                >
                  Back
                </button>
                <a
                  href={contactLinks.tel}
                  className="button-ghost hover:button-ghost-hover flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-[11px] font-bold tracking-[0.12em] uppercase"
                >
                  Call
                </a>
                <a
                  href={contactLinks.email}
                  className="button-ghost hover:button-ghost-hover flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-[11px] font-bold tracking-[0.12em] uppercase"
                >
                  Email
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
