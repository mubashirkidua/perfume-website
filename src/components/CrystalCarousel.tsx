"use client";

import { useEffect, useRef } from "react";
import CrystalBottle from "./CrystalBottle";
import { usePayment } from "./PaymentProvider";
import { useCart } from "./CartProvider";
import { useCatalog } from "./CatalogProvider";
import { useCurrency } from "./CurrencyProvider";
import { crystalBottles, products } from "../data/site";

export interface CarouselItem {
  id: string;
  name: string;
  tag?: string;
  image: string;
  glowClass: string;
  price: number;
  size?: string;
}

const STUDIO_IDS = new Set([
  "ruby",
  "emerald",
  "amethyst",
  "rose",
  "crystal",
]);

const DEFAULT_ITEMS: CarouselItem[] = [
  ...products.map((p) => ({
    id: p.id,
    name: p.name,
    tag: p.tagline,
    image: p.image,
    glowClass:
      p.accent === "blue"
        ? "bg-ocean-400/35"
        : p.accent === "noir"
          ? "bg-slate-400/35"
          : "bg-gold-300/35",
    price: p.price,
    size: p.size,
  })),
  ...crystalBottles
    .filter((b) => STUDIO_IDS.has(b.id))
    .map((b) => ({
      id: b.id,
      name: b.name,
      tag: b.subtitle,
      image: b.image,
      glowClass: b.glow,
      price: b.price,
      size: b.size,
    })),
];

function CarouselCard({
  item,
  imageClassName,
}: {
  item: CarouselItem;
  imageClassName: string;
}) {
  const { openPayment } = usePayment();
  const { addItem } = useCart();
  const { getItem } = useCatalog();
  const { formatPrice } = useCurrency();
  const live = getItem(item.id);
  const price = live?.price ?? item.price;
  const stock = live?.stock ?? 50;
  const outOfStock = stock <= 0;
  const resolvedSize = item.size ?? "50ml Eau de Parfum";

  return (
    <div className="group/card relative flex w-[118px] flex-col items-center text-center">
      <button
        type="button"
        disabled={outOfStock}
        onClick={() =>
          openPayment({
            id: item.id,
            name: item.name,
            price,
            size: resolvedSize,
            image: item.image,
          })
        }
        aria-label={`Order ${item.name} — complete payment`}
        className="flex flex-col items-center cursor-pointer disabled:cursor-not-allowed"
      >
        <CrystalBottle
          src={item.image}
          alt={`${item.name} — crystal perfume bottle by The Ocean Perfumes`}
          glowClass={item.glowClass}
          size="small"
          spin="none"
          float={false}
          imageClassName={imageClassName}
        />
        <p className="mt-2 font-serif text-xs font-semibold text-pearl drop-shadow-lg sm:text-sm">
          {item.name}
        </p>
      </button>

      <div className="mt-1 flex items-center justify-center">
        <span className="whitespace-nowrap rounded-full border border-gold-300/40 bg-ocean-950/85 px-2.5 py-0.5 text-[10px] font-bold text-gold-gradient shadow-gold backdrop-blur-md">
          {formatPrice(price)}
        </span>
      </div>

      <div className="mt-1.5 flex items-center justify-center gap-1 opacity-0 transition-all duration-300 group-hover/card:opacity-100 max-md:opacity-100">
        {outOfStock ? (
          <span className="rounded-full border border-red-400/50 bg-ocean-950/90 px-2.5 py-1 text-[9px] font-bold tracking-wider text-red-300 uppercase">
            Sold Out
          </span>
        ) : (
          <>
            <button
              type="button"
              onClick={() =>
                addItem({
                  id: item.id,
                  name: item.name,
                  price,
                  size: resolvedSize,
                  image: item.image,
                })
              }
              aria-label={`Add ${item.name} to bag`}
              className="whitespace-nowrap rounded-full border border-gold-300/60 bg-ocean-950/90 px-2.5 py-1 text-[9px] font-bold tracking-[0.12em] text-gold-200 uppercase backdrop-blur-md transition hover:bg-gold-300 hover:text-ocean-950 cursor-pointer"
            >
              + Bag
            </button>
            <button
              type="button"
              onClick={() =>
                openPayment({
                  id: item.id,
                  name: item.name,
                  price,
                  size: resolvedSize,
                  image: item.image,
                })
              }
              aria-label={`Buy ${item.name} now`}
              className="whitespace-nowrap rounded-full border border-white/20 bg-ocean-950/90 px-2.5 py-1 text-[9px] font-bold tracking-[0.12em] text-pearl uppercase backdrop-blur-md transition hover:border-gold-300/60 hover:text-gold-200 max-md:hidden cursor-pointer"
            >
              Order
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function CrystalCarousel({
  items = DEFAULT_ITEMS,
  radius = 215,
  duration = 26000,
  imageClassName = "w-16 sm:w-20",
  stageClassName = "h-[540px] w-[540px]",
}: {
  items?: CarouselItem[];
  radius?: number;
  duration?: number;
  imageClassName?: string;
  stageClassName?: string;
}) {
  const itemsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const pausedRef = useRef(false);

  useEffect(() => {
    const count = items.length;
    let raf = 0;
    const tick = (t: number) => {
      if (!pausedRef.current) {
        const angle = ((t % duration) / duration) * 360;
        items.forEach((item, i) => {
          const el = itemsRef.current.get(item.id);
          if (!el) return;
          const a = angle + (i * 360) / count;
          el.style.transform = `translate(-50%, -50%) rotate(${a}deg) translateX(${radius}px) rotate(${-a}deg)`;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [items, radius, duration]);

  return (
    <div
      className="group relative mx-auto flex items-center justify-center overflow-visible"
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
    >
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ocean-600/20 blur-[100px]"
      />
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 h-[calc(100%-6rem)] w-[calc(100%-6rem)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold-300/15"
      />
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 h-[calc(100%-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/5"
      />

      <div className={`relative ${stageClassName}`}>
        {items.map((item, i) => {
          const base = (i * 360) / items.length;
          return (
            <div
              key={item.id}
              ref={(el) => {
                if (el) itemsRef.current.set(item.id, el);
                else itemsRef.current.delete(item.id);
              }}
              className="absolute left-1/2 top-1/2 will-change-transform"
              style={{
                transform: `translate(-50%, -50%) rotate(${base}deg) translateX(${radius}px) rotate(${-base}deg)`,
              }}
            >
              <CarouselCard item={item} imageClassName={imageClassName} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
