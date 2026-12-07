"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import PaymentModal from "./PaymentModal";
import type { PaymentItem } from "../data/site";
import type { CartItem } from "./CartProvider";

type PaymentContextValue = {
  openPayment: (item?: PaymentItem) => void;
  openCartCheckout: (items: CartItem[]) => void;
};

const PaymentContext = createContext<PaymentContextValue | null>(null);

export function usePayment() {
  const ctx = useContext(PaymentContext);
  if (!ctx) throw new Error("usePayment must be used within <PaymentProvider>");
  return ctx;
}

export default function PaymentProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [item, setItem] = useState<PaymentItem | null>(null);
  const [cartItems, setCartItems] = useState<CartItem[] | null>(null);

  const openPayment = useCallback((next?: PaymentItem) => {
    setCartItems(null);
    setItem(next ?? null);
    setOpen(true);
  }, []);

  const openCartCheckout = useCallback((items: CartItem[]) => {
    setItem(null);
    setCartItems(items);
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setCartItems(null);
  }, []);

  return (
    <PaymentContext.Provider value={{ openPayment, openCartCheckout }}>
      {children}
      {open && (
        <PaymentModal item={item} cartItems={cartItems} onClose={close} />
      )}
    </PaymentContext.Provider>
  );
}
