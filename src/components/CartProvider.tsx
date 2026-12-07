"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Image from "next/image";
import { contactLinks, type PaymentItem } from "../data/site";
import { useCurrency } from "./CurrencyProvider";
import { usePayment } from "./PaymentProvider";
import { useCatalog } from "./CatalogProvider";

export type CartItem = {
  id: string;
  name: string;
  price: number;
  size: string;
  image: string;
  quantity: number;
};

const STORAGE_KEY = "ocean_perfumes_cart";
const CART_EVENT = "ocean-cart-change";
const EMPTY_CART: CartItem[] = [];

let cachedRaw: string | null = null;
let cachedParsed: CartItem[] = EMPTY_CART;

function subscribeCart(onStoreChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) onStoreChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CART_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CART_EVENT, onStoreChange);
  };
}

function getCartSnapshot(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cachedRaw = null;
      cachedParsed = EMPTY_CART;
      return EMPTY_CART;
    }
    if (raw === cachedRaw) return cachedParsed;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      cachedRaw = raw;
      cachedParsed = parsed;
      return cachedParsed;
    }
    return EMPTY_CART;
  } catch {
    return EMPTY_CART;
  }
}

function getServerCartSnapshot(): CartItem[] {
  return EMPTY_CART;
}

function writeCart(next: CartItem[]) {
  try {
    const serialized = JSON.stringify(next);
    cachedRaw = serialized;
    cachedParsed = next;
    window.localStorage.setItem(STORAGE_KEY, serialized);
    window.dispatchEvent(new Event(CART_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

type CartContextValue = {
  items: CartItem[];
  totalCount: number;
  subtotal: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: PaymentItem, qty?: number, openDrawer?: boolean) => void;
  updateQty: (id: string, qty: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within <CartProvider>");
  return ctx;
}

export default function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(
    subscribeCart,
    getCartSnapshot,
    getServerCartSnapshot
  );
  const [isOpen, setIsOpen] = useState(false);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback((item: PaymentItem, qty = 1, openDrawer = true) => {
    const current = getCartSnapshot();
    const existing = current.find((c) => c.id === item.id);
    const next = existing
      ? current.map((c) =>
          c.id === item.id
            ? { ...c, quantity: Math.min(10, c.quantity + qty) }
            : c
        )
      : [
          ...current,
          {
            id: item.id,
            name: item.name,
            price: item.price,
            size: item.size ?? "100ml Eau de Parfum",
            image: item.image ?? "/images/studio-crystal-clear.jpg",
            quantity: Math.min(10, Math.max(1, qty)),
          },
        ];
    writeCart(next);
    if (openDrawer) setIsOpen(true);
  }, []);

  const updateQty = useCallback((id: string, qty: number) => {
    const current = getCartSnapshot();
    if (qty <= 0) {
      writeCart(current.filter((c) => c.id !== id));
      return;
    }
    writeCart(
      current.map((c) =>
        c.id === id ? { ...c, quantity: Math.min(10, qty) } : c
      )
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    const current = getCartSnapshot();
    writeCart(current.filter((c) => c.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    writeCart(EMPTY_CART);
  }, []);

  const totalCount = items.reduce((s, item) => s + item.quantity, 0);
  const subtotal = items.reduce((s, item) => s + item.price * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        subtotal,
        isOpen,
        openCart,
        closeCart,
        addItem,
        updateQty,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function CartDrawer() {
  const { items, subtotal, totalCount, isOpen, closeCart, updateQty, removeItem } =
    useCart();
  const { formatPrice } = useCurrency();
  const { openCartCheckout } = usePayment();
  const { getItem } = useCatalog();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCart();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  const resolvedItems = items.map((c) => {
    const live = getItem(c.id);
    return {
      ...c,
      price: live?.price ?? c.price,
    };
  });

  const liveSubtotal = resolvedItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const whatsappSummary = resolvedItems
    .map(
      (i) =>
        `• *${i.name}* (${i.size}) x${i.quantity} — ${formatPrice(
          i.price * i.quantity
        )}`
    )
    .join("\n");

  const whatsappUrl = contactLinks.whatsapp(
    `Hello The Ocean Perfumes! I would like to order:\n${whatsappSummary}\n\nTotal: *${formatPrice(
      liveSubtotal
    )}*`
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={closeCart}
      className="fixed inset-0 z-[85] flex justify-end bg-ocean-950/75 backdrop-blur-md animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-deep flex h-full w-full max-w-md flex-col border-l border-gold-300/25 shadow-deep"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-gold-300/40 bg-gold-300/10 text-gold-300">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M6 7h12l1 12H5L6 7Z" strokeLinejoin="round" />
                <path d="M9 7V6a3 3 0 0 1 6 0v1" strokeLinecap="round" />
              </svg>
            </span>
            <div>
              <h2 className="font-serif text-lg font-semibold text-pearl">
                Shopping Bag
              </h2>
              <p className="text-[11px] text-mist">
                {totalCount} {totalCount === 1 ? "fragrance" : "fragrances"} selected
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeCart}
            aria-label="Close shopping bag"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-ocean-950/70 text-gold-300 transition hover:rotate-90 hover:border-gold-300/70 cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {resolvedItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-gold-300/30 bg-gold-300/10 text-gold-300">
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M6 7h12l1 12H5L6 7Z" strokeLinejoin="round" />
                  <path d="M9 7V6a3 3 0 0 1 6 0v1" strokeLinecap="round" />
                </svg>
              </div>
              <p className="font-serif text-xl text-pearl">Your bag is empty</p>
              <p className="mt-2 max-w-xs text-sm text-mist">
                Add signature Eau de Parfum bottles to build your personal fragrance collection.
              </p>
              <button
                type="button"
                onClick={closeCart}
                className="button-gold hover:button-gold-hover mt-6 rounded-full px-6 py-3 text-xs font-bold tracking-[0.16em] uppercase cursor-pointer"
              >
                Explore Scents
              </button>
            </div>
          ) : (
            <ul className="space-y-3.5">
              {resolvedItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-ocean-950/55 p-3"
                >
                  <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-gold-300/25 bg-ocean-950">
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-base font-semibold text-pearl">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-mist">{item.size}</p>
                    <p className="mt-1 font-serif text-sm font-semibold text-gold-gradient">
                      {formatPrice(item.price * item.quantity)}
                    </p>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-ocean-950/70 px-1.5 py-0.5">
                        <button
                          type="button"
                          onClick={() => updateQty(item.id, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-full text-xs text-mist hover:text-gold-300 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-5 text-center text-xs font-semibold text-pearl">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.id, item.quantity + 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-full text-xs text-mist hover:text-gold-300 cursor-pointer"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="text-[11px] font-semibold tracking-wider text-mist/80 uppercase transition hover:text-red-300 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {resolvedItems.length > 0 && (
          <div className="border-t border-white/10 bg-ocean-950/80 p-5">
            <div className="mb-4 flex items-baseline justify-between">
              <span className="text-xs font-bold tracking-[0.2em] text-mist uppercase">
                Subtotal
              </span>
              <span className="font-serif text-2xl font-semibold text-gold-gradient">
                {formatPrice(liveSubtotal || subtotal)}
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  closeCart();
                  openCartCheckout(resolvedItems);
                }}
                className="button-gold hover:button-gold-hover w-full rounded-full px-6 py-3.5 text-xs font-bold tracking-[0.16em] uppercase cursor-pointer"
              >
                Checkout Now — {formatPrice(liveSubtotal)}
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="button-ghost hover:button-ghost-hover flex w-full items-center justify-center rounded-full px-6 py-3 text-[11px] font-bold tracking-[0.14em] uppercase"
              >
                Order Bag on WhatsApp
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
