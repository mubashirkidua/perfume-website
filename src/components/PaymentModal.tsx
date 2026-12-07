"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  contactLinks,
  crystalBottles,
  products,
  type PaymentItem,
} from "../data/site";
import { CurrencySwitcher, useCurrency } from "./CurrencyProvider";
import { useCart, type CartItem } from "./CartProvider";
import { useCatalog } from "./CatalogProvider";
import { cn } from "../lib/cn";

type Step = "pick" | "form" | "processing" | "success";
type Method = "card" | "cod";

type Errors = {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  card?: string;
  expiry?: string;
  cvc?: string;
};

const luhn = (digits: string) => {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = parseInt(digits[i], 10);
    if (alt) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    alt = !alt;
  }
  return sum % 10 === 0;
};

const formatCard = (value: string) =>
  value
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(.{4})/g, "$1 ")
    .trim();

const formatExpiry = (value: string) => {
  const d = value.replace(/\D/g, "").slice(0, 4);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}/${d.slice(2)}`;
};

const formatPhone = (value: string) => {
  let d = value.replace(/\D/g, "");
  if (d.startsWith("0")) d = d.slice(1);
  if (d.length > 10) d = d.slice(0, 10);
  return d.length > 4 ? `${d.slice(0, 4)} ${d.slice(4)}` : d;
};

const detectBrand = (digits: string) => {
  if (/^4/.test(digits)) return "Visa";
  if (/^5[1-5]/.test(digits)) return "Mastercard";
  if (/^3[47]/.test(digits)) return "Amex";
  if (/^6/.test(digits)) return "Discover";
  return "";
};

const ALL_ITEMS: PaymentItem[] = [
  ...products.map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    size: p.size,
    image: p.image,
  })),
  ...crystalBottles.map((b) => ({
    id: b.id,
    name: b.name,
    price: b.price,
    size: b.size,
    image: b.image,
  })),
];

export default function PaymentModal({
  item,
  cartItems = null,
  onClose,
}: {
  item: PaymentItem | null;
  cartItems?: CartItem[] | null;
  onClose: () => void;
}) {
  const [bagCheckoutActive, setBagCheckoutActive] = useState(false);
  const { formatPrice, currency } = useCurrency();
  const { items: bagItems, totalCount: bagCount, addItem, openCart, clearCart } = useCart();
  const { getItem } = useCatalog();

  const activeCartItems =
    cartItems && cartItems.length > 0
      ? cartItems
      : bagCheckoutActive
        ? bagItems.map((c) => ({
            ...c,
            price: getItem(c.id)?.price ?? c.price,
          }))
        : null;
  const isCartMode = Boolean(activeCartItems && activeCartItems.length > 0);

  const [step, setStep] = useState<Step>(
    item || (cartItems && cartItems.length > 0) ? "form" : "pick"
  );
  const [effective, setEffective] = useState<PaymentItem | null>(item);
  const [method, setMethod] = useState<Method>("card");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [card, setCard] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [orderId, setOrderId] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [quantity, setQuantity] = useState(1);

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

  const digits = card.replace(/\s/g, "");
  const brand = useMemo(() => detectBrand(digits), [digits]);

  const checkoutLines = useMemo(() => {
    if (isCartMode && activeCartItems) {
      return activeCartItems.map((c) => ({
        itemId: c.id,
        name: c.name,
        price: c.price,
        size: c.size,
        quantity: c.quantity,
      }));
    }
    if (effective) {
      return [
        {
          itemId: effective.id,
          name: effective.name,
          price: effective.price,
          size: effective.size ?? "100ml Eau de Parfum",
          quantity,
        },
      ];
    }
    return [];
  }, [isCartMode, activeCartItems, effective, quantity]);

  const total = checkoutLines.reduce(
    (sum, line) => sum + line.price * line.quantity,
    0
  );
  const liveBagTotal = bagItems.reduce(
    (sum, c) => sum + (getItem(c.id)?.price ?? c.price) * c.quantity,
    0
  );
  const totalCount = checkoutLines.reduce((sum, line) => sum + line.quantity, 0);

  const summaryLabel =
    checkoutLines.length === 1
      ? `${checkoutLines[0].name} x${checkoutLines[0].quantity}`
      : `${checkoutLines.length} fragrances (${totalCount} items)`;

  const validate = (): boolean => {
    const next: Errors = {};
    if (name.trim().length < 3) next.name = "Enter your full name.";
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = "Enter a valid email address.";
    }
    const phoneDigits = phone.replace(/\D/g, "");
    if (phoneDigits.length < 10) next.phone = "Enter a valid phone number.";
    if (method === "cod" && address.trim().length < 5)
      next.address = "Enter your delivery address.";
    if (method === "card") {
      if (digits.length !== 16) {
        next.card = "Enter a valid 16-digit card number.";
      } else if (!luhn(digits)) {
        next.card = "This card number looks invalid.";
      }
      const m = expiry.match(/^(\d{2})\/(\d{2})$/);
      if (!m) {
        next.expiry = "Use MM/YY.";
      } else {
        const month = Number(m[1]);
        const year = 2000 + Number(m[2]);
        const now = new Date();
        if (month < 1 || month > 12) {
          next.expiry = "Invalid month.";
        } else if (
          year < now.getFullYear() ||
          (year === now.getFullYear() && month < now.getMonth() + 1)
        ) {
          next.expiry = "Card has expired.";
        }
      }
      if (cvc.replace(/\D/g, "").length < 3) next.cvc = "3-4 digits.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (checkoutLines.length === 0 || !validate()) return;
    setStep("processing");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: checkoutLines.map((line) => ({
            itemId: line.itemId,
            quantity: line.quantity,
          })),
          paymentMethod: method,
          customer: {
            name,
            email: email.trim() || undefined,
            phone,
            address: method === "cod" ? address : undefined,
          },
          last4: method === "card" ? digits.slice(-4) : undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setOrderId(data.orderId);
        setEmailSent(Boolean(data.emailSent));
        if (isCartMode) clearCart();
        setStep("success");
      } else {
        setErrors({ card: data.error || "Order could not be placed." });
        setStep("form");
      }
    } catch {
      setErrors({ card: "Network error. Please try again." });
      setStep("form");
    }
  };

  const whatsappItemsText = checkoutLines
    .map((l) => `${l.name} x${l.quantity}`)
    .join(", ");

  const confirmUrl =
    checkoutLines.length > 0
      ? contactLinks.whatsapp(
          `Hello The Ocean Perfumes! I just placed an order for *${whatsappItemsText}* (${formatPrice(
            total
          )}) via ${method === "cod" ? "Cash on Delivery" : "Card payment"}. Order reference: ${orderId}. Please confirm my order.\n\nName: ${name}${
            email ? `\nEmail: ${email}` : ""
          }\nPhone: ${phone}${address ? `\nAddress: ${address}` : ""}`
        )
      : "#";

  const inputClass = (hasError?: string) =>
    cn(
      "w-full rounded-xl border bg-ocean-950/50 px-4 py-3 text-[15px] text-pearl placeholder:text-mist/50 outline-none transition-all duration-300",
      hasError
        ? "border-red-400/70 focus:border-red-300"
        : "border-white/15 focus:border-gold-300/70 focus:shadow-[0_0_0_1px_rgba(214,179,106,0.4)]"
    );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        isCartMode
          ? "Shopping Bag Checkout"
          : effective
            ? `Secure checkout for ${effective.name}`
            : "Choose your fragrance"
      }
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-ocean-950/85 p-3 backdrop-blur-xl animate-fade-in sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-deep relative flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-[24px] shadow-deep animate-rise"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-ocean-950/60 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              if (step === "form" && !item && !(cartItems && cartItems.length > 0)) {
                setErrors({});
                setBagCheckoutActive(false);
                setStep("pick");
              } else {
                onClose();
              }
            }}
            aria-label="Go back"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-ocean-950/70 px-3 py-1.5 text-[11px] font-bold tracking-[0.14em] text-gold-200 uppercase transition-all duration-300 hover:border-gold-300/70 hover:text-gold-300"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M11 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back
          </button>

          <div className="flex items-center gap-2">
            <CurrencySwitcher />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-ocean-950/70 text-gold-300 transition-all duration-300 hover:rotate-90 hover:border-gold-300/70"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto">
          {step !== "success" && isCartMode && checkoutLines.length > 0 && (
            <div className="border-b border-white/10 bg-ocean-950/45 px-4 py-3 sm:px-5">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold tracking-[0.18em] text-gold-300 uppercase">
                <span>Shopping Bag ({totalCount} items)</span>
                <span>{formatPrice(total)}</span>
              </div>
              <div className="max-h-24 space-y-1 overflow-y-auto pr-1 text-xs text-mist">
                {checkoutLines.map((line) => (
                  <div key={line.itemId} className="flex items-center justify-between gap-2">
                    <span className="truncate text-pearl">
                      {line.name} <span className="text-mist">×{line.quantity}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-gold-200">
                      {formatPrice(line.price * line.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step !== "success" && !isCartMode && effective && (
            <div className="flex items-center gap-3 border-b border-white/10 bg-ocean-950/40 px-4 py-3 sm:px-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gold-300/40 bg-gold-300/10 text-gold-300">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="2.5" y="5.5" width="19" height="13" rx="3" />
                  <path d="M2.5 10h19M6 15h4" strokeLinecap="round" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-base text-pearl sm:text-lg">{effective.name}</p>
                <p className="text-[11px] text-mist">
                  {effective.size} · <span className="font-semibold text-gold-gradient">{formatPrice(effective.price)}</span>
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-full border border-white/15 bg-ocean-950/50 px-1.5 py-0.5">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-mist transition hover:text-gold-300"
                >
                  −
                </button>
                <span className="w-5 text-center text-xs font-semibold text-pearl">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-mist transition hover:text-gold-300"
                >
                  +
                </button>
              </div>
            </div>
          )}

          <div className="p-4 sm:p-5">
            {step === "pick" && (
              <div>
                <p className="mb-3.5 flex items-center gap-2 text-[11px] font-bold tracking-[0.28em] text-mist uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold-300" />
                  Choose Your Fragrance
                </p>
                <div className="grid max-h-[50vh] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
                  {ALL_ITEMS.map((p) => {
                    const live = getItem(p.id);
                    const livePrice = live?.price ?? p.price;
                    const outOfStock = (live?.stock ?? 50) <= 0;
                    const inBag = bagItems.find((b) => b.id === p.id);
                    const resolvedItem = { ...p, price: livePrice };

                    return (
                      <div
                        key={p.id}
                        className="group/pick flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.04] p-2 text-center transition-all duration-300 hover:border-gold-300/45"
                      >
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => {
                            setBagCheckoutActive(false);
                            setEffective(resolvedItem);
                            setStep("form");
                          }}
                          className="flex w-full flex-col items-center cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <div className="relative h-14 w-full">
                            <Image
                              src={p.image ?? "/images/studio-crystal-clear.jpg"}
                              alt={p.name}
                              fill
                              sizes="120px"
                              className="object-contain transition-transform duration-300 group-hover/pick:scale-110"
                            />
                          </div>
                          <p className="mt-1.5 line-clamp-1 font-serif text-xs text-pearl">{p.name}</p>
                          <p className="mt-0.5 text-[11px] font-bold text-gold-gradient">{formatPrice(livePrice)}</p>
                        </button>

                        {outOfStock ? (
                          <span className="mt-1.5 w-full rounded-full border border-red-400/40 px-2 py-1 text-[9px] font-bold text-red-300 uppercase">
                            Sold Out
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addItem(resolvedItem, 1, false)}
                            aria-label={`Add ${p.name} to shopping bag`}
                            className={cn(
                              "mt-1.5 w-full rounded-full border px-2 py-1 text-[9px] font-bold tracking-[0.1em] uppercase transition cursor-pointer",
                              inBag
                                ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-200 hover:bg-emerald-400/25"
                                : "border-gold-300/45 bg-ocean-950/75 text-gold-200 hover:bg-gold-300 hover:text-ocean-950"
                            )}
                          >
                            {inBag ? `+ Bag (${inBag.quantity})` : "+ Bag"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {bagCount > 0 && (
                  <div className="mt-4 flex items-center gap-2 rounded-2xl border border-gold-300/35 bg-ocean-950/80 p-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        openCart();
                      }}
                      className="button-ghost hover:button-ghost-hover rounded-full px-3.5 py-2 text-[10px] font-bold tracking-[0.12em] uppercase cursor-pointer"
                    >
                      Bag ({bagCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEffective(null);
                        setBagCheckoutActive(true);
                        setStep("form");
                      }}
                      className="button-gold hover:button-gold-hover flex-1 rounded-full px-4 py-2 text-[10px] font-bold tracking-[0.12em] uppercase cursor-pointer"
                    >
                      Checkout Bag — {formatPrice(liveBagTotal)}
                    </button>
                  </div>
                )}
              </div>
            )}

            {step === "form" && checkoutLines.length > 0 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
                noValidate
              >
                <div className="mb-3.5 grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-ocean-950/50 p-1">
                  <button
                    type="button"
                    onClick={() => setMethod("card")}
                    className={cn(
                      "rounded-lg px-3 py-2 text-[11px] font-bold tracking-[0.1em] uppercase transition",
                      method === "card"
                        ? "bg-gold-300/20 text-gold-200"
                        : "text-mist hover:text-pearl"
                    )}
                  >
                    Card
                  </button>
                  <button
                    type="button"
                    onClick={() => setMethod("cod")}
                    className={cn(
                      "rounded-lg px-3 py-2 text-[11px] font-bold tracking-[0.1em] uppercase transition",
                      method === "cod"
                        ? "bg-gold-300/20 text-gold-200"
                        : "text-mist hover:text-pearl"
                    )}
                  >
                    Cash on Delivery
                  </button>
                </div>

                <div className="flex flex-col gap-2.5">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="pm-name" className="mb-1 block text-[10px] font-bold tracking-[0.16em] text-mist uppercase">
                        Full Name
                      </label>
                      <input
                        id="pm-name"
                        type="text"
                        autoComplete="name"
                        autoFocus
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Ali Ahmed"
                        className={cn(inputClass(errors.name), "px-3 py-2 text-sm")}
                      />
                      {errors.name && <p className="mt-1 text-[11px] text-red-300">{errors.name}</p>}
                    </div>

                    <div>
                      <label htmlFor="pm-phone" className="mb-1 block text-[10px] font-bold tracking-[0.16em] text-mist uppercase">
                        Phone Number
                      </label>
                      <input
                        id="pm-phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(formatPhone(e.target.value))}
                        placeholder="3XX XXXX XXX"
                        className={cn(inputClass(errors.phone), "px-3 py-2 text-sm")}
                      />
                      {errors.phone && <p className="mt-1 text-[11px] text-red-300">{errors.phone}</p>}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="pm-email" className="mb-1 block text-[10px] font-bold tracking-[0.16em] text-mist uppercase">
                      Email (Order Receipt & Tracking)
                    </label>
                    <input
                      id="pm-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={cn(inputClass(errors.email), "px-3 py-2 text-sm")}
                    />
                    {errors.email && <p className="mt-1 text-[11px] text-red-300">{errors.email}</p>}
                  </div>

                  {method === "cod" && (
                    <div>
                      <label htmlFor="pm-address" className="mb-1 block text-[10px] font-bold tracking-[0.16em] text-mist uppercase">
                        Delivery Address
                      </label>
                      <textarea
                        id="pm-address"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Street, area, city, landmark…"
                        rows={2}
                        className={cn(inputClass(errors.address), "resize-none px-3 py-2 text-sm")}
                      />
                      {errors.address && <p className="mt-1 text-[11px] text-red-300">{errors.address}</p>}
                    </div>
                  )}

                  {method === "card" && (
                    <>
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label htmlFor="pm-card" className="text-[10px] font-bold tracking-[0.16em] text-mist uppercase">
                            Card Number
                          </label>
                          <span className="text-[10px] font-semibold text-gold-300">{brand || "Visa / Mastercard"}</span>
                        </div>
                        <input
                          id="pm-card"
                          type="text"
                          inputMode="numeric"
                          autoComplete="cc-number"
                          value={card}
                          onChange={(e) => setCard(formatCard(e.target.value))}
                          placeholder="1234 5678 9012 3456"
                          className={cn(inputClass(errors.card), "px-3 py-2 text-sm")}
                        />
                        {errors.card && <p className="mt-1 text-[11px] text-red-300">{errors.card}</p>}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label htmlFor="pm-expiry" className="mb-1 block text-[10px] font-bold tracking-[0.16em] text-mist uppercase">
                            Expiry
                          </label>
                          <input
                            id="pm-expiry"
                            type="text"
                            inputMode="numeric"
                            autoComplete="cc-exp"
                            value={expiry}
                            onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                            placeholder="MM/YY"
                            className={cn(inputClass(errors.expiry), "px-3 py-2 text-sm")}
                          />
                          {errors.expiry && <p className="mt-1 text-[11px] text-red-300">{errors.expiry}</p>}
                        </div>
                        <div>
                          <label htmlFor="pm-cvc" className="mb-1 block text-[10px] font-bold tracking-[0.16em] text-mist uppercase">
                            CVC
                          </label>
                          <input
                            id="pm-cvc"
                            type="text"
                            inputMode="numeric"
                            autoComplete="cc-csc"
                            value={cvc}
                            onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))}
                            placeholder="123"
                            className={cn(inputClass(errors.cvc), "px-3 py-2 text-sm")}
                          />
                          {errors.cvc && <p className="mt-1 text-[11px] text-red-300">{errors.cvc}</p>}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 rounded-xl border border-gold-300/30 bg-gold-300/10 px-3 py-2 text-[11px] text-gold-200">
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <rect x="4" y="10" width="16" height="11" rx="2" />
                          <path d="M8 10V7a4 4 0 0 1 8 0v3" strokeLinecap="round" />
                        </svg>
                        Demo card transaction — no real payment is taken.
                      </div>
                    </>
                  )}

                  <div className="mt-1 flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!item && !(cartItems && cartItems.length > 0)) {
                          setErrors({});
                          setBagCheckoutActive(false);
                          setStep("pick");
                        } else {
                          onClose();
                        }
                      }}
                      className="button-ghost hover:button-ghost-hover rounded-full px-5 py-3 text-[12px] font-bold tracking-[0.14em] uppercase"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      className="button-gold hover:button-gold-hover flex-1 rounded-full px-6 py-3 text-[12px] font-bold tracking-[0.14em] uppercase"
                    >
                      {method === "cod"
                        ? `Place Order — ${formatPrice(total)}`
                        : `Pay ${formatPrice(total)}`}
                    </button>
                  </div>

                  <p className="text-center text-[10px] leading-relaxed text-mist/90">
                    {method === "cod"
                      ? "Pay in cash when your order is delivered anywhere in Pakistan."
                      : currency === "USD"
                        ? `Demo checkout (${formatPrice(total)} ≈ PKR ${total.toLocaleString("en-PK")}) — connect Stripe / payment gateway for real transactions.`
                        : "Demo checkout — connect Stripe / JazzCash / EasyPaisa for real transactions."}
                  </p>
                </div>
              </form>
            )}

          {step === "processing" && checkoutLines.length > 0 && (
            <div className="flex flex-col items-center py-14 text-center">
              <div className="relative h-20 w-20">
                <div className="absolute inset-0 animate-spin rounded-full border-2 border-gold-300/20 border-t-gold-300" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg viewBox="0 0 24 24" className="h-8 w-8 text-gold-300" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="2.5" y="5.5" width="19" height="13" rx="3" />
                    <path d="M2.5 10h19M6 15h4" strokeLinecap="round" />
                  </svg>
                </div>
              </div>
              <p className="mt-6 font-serif text-xl text-pearl">
                {method === "cod" ? "Placing your order…" : "Processing payment…"}
              </p>
              <p className="mt-2 text-sm text-mist">
                {method === "cod"
                  ? `Confirming ${summaryLabel} (${formatPrice(total)}) for delivery`
                  : `Securely authorising ${formatPrice(total)} for ${summaryLabel}`}
              </p>
            </div>
          )}

          {step === "success" && checkoutLines.length > 0 && (
            <div className="flex flex-col items-center py-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-400/15 text-emerald-300">
                <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <p className="mt-4 font-serif text-2xl text-pearl">
                {method === "cod" ? "Order Placed" : "Payment Successful"}
              </p>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-mist">
                {method === "cod"
                  ? `Thank you ${name}! Your order for ${summaryLabel} (${formatPrice(
                      total
                    )}) will be delivered.`
                  : `Thank you ${name}! Your order for ${summaryLabel} (${formatPrice(
                      total
                    )}) has been confirmed.`}
              </p>
              {emailSent && email && (
                <p className="mt-2 text-xs text-emerald-300">
                  Receipt logged for {email}
                </p>
              )}
              <div className="mt-4 rounded-2xl border border-white/10 bg-ocean-950/50 px-6 py-3">
                <p className="text-[10px] font-bold tracking-[0.28em] text-mist uppercase">Order Reference</p>
                <p className="mt-1 font-mono text-lg tracking-wider text-gold-300">{orderId}</p>
              </div>
              <div className="mt-6 flex w-full flex-col gap-2.5">
                <Link
                  href={`/track-order?id=${encodeURIComponent(orderId)}`}
                  onClick={onClose}
                  className="button-gold hover:button-gold-hover flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-[12px] font-bold tracking-[0.16em] uppercase"
                >
                  Track Your Order →
                </Link>
                <a
                  href={confirmUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button-ghost hover:button-ghost-hover flex items-center justify-center gap-2 rounded-full px-7 py-3 text-[12px] font-bold tracking-[0.16em] uppercase"
                >
                  Confirm on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-xs font-semibold tracking-[0.14em] text-mist uppercase transition hover:text-gold-200 py-2 cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
