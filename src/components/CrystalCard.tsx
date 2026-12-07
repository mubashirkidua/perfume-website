"use client";

import CrystalBottle from "./CrystalBottle";
import { usePayment } from "./PaymentProvider";
import { useCart } from "./CartProvider";
import { useCatalog } from "./CatalogProvider";
import { useCurrency } from "./CurrencyProvider";
import { type CrystalBottle as CrystalBottleType } from "../data/site";

export default function CrystalCard({
  bottle,
}: {
  bottle: CrystalBottleType;
}) {
  const { openPayment } = usePayment();
  const { addItem } = useCart();
  const { getItem } = useCatalog();
  const { formatPrice } = useCurrency();
  const live = getItem(bottle.id);
  const price = live?.price ?? bottle.price;
  const stock = live?.stock ?? 50;
  const outOfStock = stock <= 0;

  return (
    <div className="group glass relative flex h-full flex-col items-center rounded-[24px] p-4 text-center transition-all duration-500 hover:-translate-y-1.5 hover:border-gold-300/40 hover:shadow-gold">
      <div className="relative w-full py-1">
        <CrystalBottle
          src={bottle.image}
          alt={`${bottle.name} — crystal perfume bottle by The Ocean Perfumes`}
          glowClass={bottle.glow}
          size="small"
          spin="none"
          float={false}
          imageClassName="mx-auto w-36 sm:w-40"
        />
      </div>

      <div className="mt-4 flex flex-1 flex-col items-center w-full">
        <h3 className={`font-serif text-lg font-semibold text-pearl ${bottle.color}`}>
          {bottle.name}
        </h3>
        <p className="mt-1 text-[10px] font-semibold tracking-[0.2em] text-mist uppercase">
          {bottle.subtitle}
        </p>
        <p className="mt-1 text-[11px] text-mist">{bottle.size}</p>
        <p className="mt-2 font-serif text-lg font-semibold text-gold-gradient">
          {formatPrice(price)}
        </p>

        <div className="mt-4 w-full pt-1">
          {outOfStock ? (
            <span className="flex w-full items-center justify-center rounded-full border border-red-400/50 bg-ocean-950/85 px-4 py-2.5 text-[11px] font-bold tracking-[0.16em] text-red-300 uppercase">
              Out of Stock
            </span>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  openPayment({
                    id: bottle.id,
                    name: bottle.name,
                    price,
                    size: bottle.size,
                    image: bottle.image,
                  })
                }
                aria-label={`Order ${bottle.name} now`}
                className="button-gold hover:button-gold-hover flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[11px] font-bold tracking-[0.12em] uppercase cursor-pointer"
              >
                Order Now
              </button>
              <button
                type="button"
                onClick={() =>
                  addItem({
                    id: bottle.id,
                    name: bottle.name,
                    price,
                    size: bottle.size,
                    image: bottle.image,
                  })
                }
                aria-label={`Add ${bottle.name} to bag`}
                className="button-ghost hover:button-ghost-hover flex items-center justify-center rounded-full px-3 py-2.5 text-[11px] font-bold tracking-[0.12em] uppercase cursor-pointer"
              >
                + Bag
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
