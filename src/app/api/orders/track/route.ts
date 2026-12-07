import { NextResponse } from "next/server";
import { getOrder } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawId = (searchParams.get("id") ?? "").trim().toUpperCase();

  if (!rawId) {
    return NextResponse.json(
      { success: false, error: "Please enter an Order ID." },
      { status: 400 }
    );
  }

  const order = await getOrder(rawId);

  if (!order) {
    return NextResponse.json(
      { success: false, error: `No order found for reference "${rawId}".` },
      { status: 404 }
    );
  }

  const firstName = order.customer.name.split(/\s+/)[0] || "Valued Customer";
  const items =
    order.items && order.items.length > 0
      ? order.items
      : [
          {
            itemId: order.itemId,
            itemName: order.itemName,
            itemPrice: order.itemPrice,
            quantity: order.quantity,
            size: order.size,
            image: order.image,
          },
        ];

  return NextResponse.json({
    success: true,
    order: {
      id: order.id,
      status: order.status,
      amount: order.amount,
      paymentMethod: order.paymentMethod,
      createdAt: order.createdAt,
      customerFirstName: firstName,
      emailSent: Boolean(order.emailSent),
      items,
    },
  });
}
