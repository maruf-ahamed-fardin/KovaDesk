import type { Currency } from "./types";

export function formatMoney(usd: number, bdt: number, currency: Currency): string {
  if (currency === "BDT") {
    return `৳${Math.round(bdt).toLocaleString("en-US")}`;
  }
  return `$${usd.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(usd) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatSingleCurrency(amount: number, currency: Currency): string {
  if (currency === "BDT") {
    return `৳${Math.round(amount).toLocaleString("en-US")}`;
  }
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
