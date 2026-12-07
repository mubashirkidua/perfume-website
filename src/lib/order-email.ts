export type OrderEmailInput = {
  orderId: string;
  customerName: string;
  customerEmail?: string;
  amountPKR: number;
  paymentMethod: "card" | "cod";
  items: Array<{
    itemName: string;
    quantity: number;
    itemPrice: number;
    size?: string;
  }>;
};

export type OrderEmailResult = {
  sent: boolean;
  providerId?: string;
};

/**
 * Plug-and-play order confirmation email hook for the store owner / buyer.
 *
 * Replace the body below with your real transactional email provider (Resend,
 * SendGrid, Postmark, or Nodemailer SMTP) using server-side env vars:
 *
 *   const res = await fetch("https://api.resend.com/emails", {
 *     method: "POST",
 *     headers: {
 *       Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
 *       "Content-Type": "application/json",
 *     },
 *     body: JSON.stringify({
 *       from: "The Ocean Perfumes <orders@yourdomain.com>",
 *       to: input.customerEmail,
 *       subject: `Order Confirmed — ${input.orderId}`,
 *       html: `<p>Thank you ${input.customerName}...</p>`,
 *     }),
 *   });
 */
export async function sendOrderConfirmationEmail(
  input: OrderEmailInput
): Promise<OrderEmailResult> {
  if (!input.customerEmail) {
    return { sent: false };
  }

  // Demo fallback until client connects Resend / SendGrid / SMTP
  return {
    sent: true,
    providerId: `demo-mail-${input.orderId}`,
  };
}
