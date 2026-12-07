import { NextResponse } from "next/server";
import { getCatalogItem } from "@/lib/catalog";
import {
  createOrder,
  deductStock,
  generateOrderId,
  restoreStock,
  type OrderLineItem,
} from "@/lib/db";
import { processCardPayment } from "@/lib/payment-gateway";
import { sendOrderConfirmationEmail } from "@/lib/order-email";

export const runtime = "nodejs";

type CheckoutLineInput = {
  itemId?: string;
  quantity?: number;
};

type CheckoutBody = {
  itemId?: string;
  quantity?: number;
  items?: CheckoutLineInput[];
  paymentMethod?: "card" | "cod";
  customer?: { name?: string; phone?: string; email?: string; address?: string };
  last4?: string;
};

export async function POST(req: Request) {
  let body: CheckoutBody = {};
  try {
    body = (await req.json()) as CheckoutBody;
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request." }, { status: 400 });
  }

  const method = body.paymentMethod === "cod" ? "cod" : "card";

  const customerName = (body.customer?.name ?? "").trim();
  const customerPhone = (body.customer?.phone ?? "").trim();
  const customerEmail = (body.customer?.email ?? "").trim();
  const customerAddress = (body.customer?.address ?? "").trim();

  if (customerName.length < 3) {
    return NextResponse.json(
      { success: false, error: "Please enter your full name." },
      { status: 400 }
    );
  }
  const phoneDigits = customerPhone.replace(/\D/g, "");
  if (phoneDigits.length < 10) {
    return NextResponse.json(
      { success: false, error: "Please enter a valid phone number." },
      { status: 400 }
    );
  }
  if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    return NextResponse.json(
      { success: false, error: "Please enter a valid email address." },
      { status: 400 }
    );
  }
  if (method === "cod" && customerAddress.length < 5) {
    return NextResponse.json(
      { success: false, error: "Please enter your delivery address." },
      { status: 400 }
    );
  }

  // Normalize single-item or multi-item cart payload
  const rawLines: CheckoutLineInput[] =
    Array.isArray(body.items) && body.items.length > 0
      ? body.items
      : body.itemId
        ? [{ itemId: body.itemId, quantity: body.quantity }]
        : [];

  if (rawLines.length === 0) {
    return NextResponse.json(
      { success: false, error: "Your shopping bag is empty." },
      { status: 400 }
    );
  }

  // Merge duplicate itemIds cleanly
  const mergedQty = new Map<string, number>();
  for (const line of rawLines) {
    const id = String(line.itemId ?? "").trim();
    if (!id) continue;
    const qty = Math.max(1, Math.min(10, Number(line.quantity) || 1));
    mergedQty.set(id, Math.min(10, (mergedQty.get(id) ?? 0) + qty));
  }

  if (mergedQty.size === 0) {
    return NextResponse.json(
      { success: false, error: "No valid products found in order." },
      { status: 400 }
    );
  }

  const lineItems: OrderLineItem[] = [];
  let amount = 0;
  let totalQuantity = 0;

  for (const [id, quantity] of mergedQty.entries()) {
    const item = await getCatalogItem(id);
    if (!item) {
      return NextResponse.json(
        { success: false, error: "One or more products were not found." },
        { status: 400 }
      );
    }
    if (item.stock <= 0) {
      return NextResponse.json(
        { success: false, error: `${item.name} is currently out of stock.` },
        { status: 400 }
      );
    }
    if (item.stock < quantity) {
      return NextResponse.json(
        {
          success: false,
          error: `Only ${item.stock} left in stock for ${item.name}. Please reduce the quantity.`,
        },
        { status: 400 }
      );
    }
    lineItems.push({
      itemId: item.id,
      itemName: item.name,
      itemPrice: item.price,
      quantity,
      size: item.size,
      image: item.image,
    });
    amount += item.price * quantity;
    totalQuantity += quantity;
  }

  // Deduct stock for all items with rollback if any fail
  const deductedItems: Array<{ id: string; quantity: number }> = [];
  for (const line of lineItems) {
    const res = await deductStock(line.itemId, line.quantity);
    if (!res.ok) {
      for (const prev of deductedItems) {
        await restoreStock(prev.id, prev.quantity);
      }
      return NextResponse.json(
        {
          success: false,
          error: `Only ${res.stock} left in stock for ${line.itemName}. Please reduce the quantity.`,
        },
        { status: 400 }
      );
    }
    deductedItems.push({ id: line.itemId, quantity: line.quantity });
  }

  const orderId = generateOrderId();
  let transactionId: string | undefined;

  if (method === "card") {
    const payment = await processCardPayment({
      amount,
      currency: "PKR",
      orderId,
      cardLast4: body.last4 ?? "",
    });
    if (!payment.success) {
      for (const prev of deductedItems) {
        await restoreStock(prev.id, prev.quantity);
      }
      return NextResponse.json(
        { success: false, error: payment.error || "Payment could not be processed." },
        { status: 400 }
      );
    }
    transactionId = payment.transactionId;
  }

  const first = lineItems[0];
  const summaryName =
    lineItems.length === 1
      ? first.itemName
      : `${first.itemName} + ${lineItems.length - 1} more`;

  const emailResult = await sendOrderConfirmationEmail({
    orderId,
    customerName,
    customerEmail: customerEmail || undefined,
    amountPKR: amount,
    paymentMethod: method,
    items: lineItems,
  });

  await createOrder({
    id: orderId,
    itemId: lineItems.length === 1 ? first.itemId : "cart",
    itemName: summaryName,
    itemPrice: lineItems.length === 1 ? first.itemPrice : Math.round(amount / totalQuantity),
    quantity: totalQuantity,
    size: lineItems.length === 1 ? first.size : `${lineItems.length} fragrances`,
    image: first.image,
    items: lineItems,
    amount,
    paymentMethod: method,
    customer: {
      name: customerName,
      phone: customerPhone,
      email: customerEmail || undefined,
      address: customerAddress || undefined,
    },
    status: "pending",
    createdAt: new Date().toISOString(),
    last4: method === "card" ? body.last4 ?? undefined : undefined,
    transactionId,
    emailSent: emailResult.sent,
  });

  return NextResponse.json({
    success: true,
    orderId,
    amount,
    items: lineItems,
    emailSent: emailResult.sent,
    paymentMethod: method,
  });
}
