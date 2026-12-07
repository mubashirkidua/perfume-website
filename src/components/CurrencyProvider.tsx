"use client";

import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  formatCurrencyPrice,
  type CurrencyCode,
} from "../lib/currency";
import { cn } from "../lib/cn";

const STORAGE_KEY = "ocean_perfumes_currency";
const CURRENCY_EVENT = "ocean-currency-change";

type CurrencyContextValue = {
  currency: CurrencyCode;
  setCurrency: (next: CurrencyCode) => void;
  formatPrice: (pkrAmount: number) => string;
};

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

function subscribeCurrency(onStoreChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) onStoreChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CURRENCY_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CURRENCY_EVENT, onStoreChange);
  };
}

function getCurrencySnapshot(): CurrencyCode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === "PKR" || saved === "USD" ? saved : "USD";
  } catch {
    return "USD";
  }
}

function getServerCurrencySnapshot(): CurrencyCode {
  return "USD";
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error("useCurrency must be used within <CurrencyProvider>");
  }
  return ctx;
}

export default function CurrencyProvider({
  children,
}: {
  children: ReactNode;
}) {
  const currency = useSyncExternalStore(
    subscribeCurrency,
    getCurrencySnapshot,
    getServerCurrencySnapshot
  );

  const setCurrency = (next: CurrencyCode) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      window.dispatchEvent(new Event(CURRENCY_EVENT));
    } catch {
      // Ignore storage write errors
    }
  };

  const formatPrice = (pkrAmount: number) =>
    formatCurrencyPrice(pkrAmount, currency);

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, formatPrice }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function PriceText({
  amount,
  className,
}: {
  amount: number;
  className?: string;
}) {
  const { formatPrice } = useCurrency();
  return <span className={className}>{formatPrice(amount)}</span>;
}

export function CurrencySwitcher({
  className,
}: {
  className?: string;
}) {
  const { currency, setCurrency } = useCurrency();

  return (
    <div
      role="group"
      aria-label="Select currency"
      className={cn(
        "inline-flex items-center rounded-full border border-gold-300/35 bg-ocean-950/75 p-0.5 backdrop-blur-md",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setCurrency("USD")}
        aria-pressed={currency === "USD"}
        className={cn(
          "rounded-full px-2.5 py-1 text-[11px] font-bold tracking-[0.12em] uppercase transition-all duration-300 cursor-pointer",
          currency === "USD"
            ? "bg-gold-300 text-ocean-950 shadow-sm"
            : "text-mist hover:text-gold-200"
        )}
      >
        $ USD
      </button>
      <button
        type="button"
        onClick={() => setCurrency("PKR")}
        aria-pressed={currency === "PKR"}
        className={cn(
          "rounded-full px-2.5 py-1 text-[11px] font-bold tracking-[0.12em] uppercase transition-all duration-300 cursor-pointer",
          currency === "PKR"
            ? "bg-gold-300 text-ocean-950 shadow-sm"
            : "text-mist hover:text-gold-200"
        )}
      >
        PKR
      </button>
    </div>
  );
}
