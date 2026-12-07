export type CurrencyCode = "USD" | "PKR";

export const USD_EXCHANGE_RATE = 278;

export function convertFromPKR(pkrAmount: number, currency: CurrencyCode): number {
  if (currency === "PKR") return pkrAmount;
  return pkrAmount / USD_EXCHANGE_RATE;
}

export function formatCurrencyPrice(
  pkrAmount: number,
  currency: CurrencyCode
): string {
  if (currency === "PKR") {
    return `PKR ${pkrAmount.toLocaleString("en-PK")}`;
  }

  const usdAmount = pkrAmount / USD_EXCHANGE_RATE;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(usdAmount);
}
