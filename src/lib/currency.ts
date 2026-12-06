/**
 * CondoAI amounts are always euros (Portuguese condominium money).
 * The UI locale only changes number formatting, never the currency code.
 */
export function getCurrencyConfig(locale: string) {
  return {
    numberLocale: locale === "pt" ? "pt-PT" : "en-US",
    currency: "EUR" as const,
    symbol: "€",
  };
}

export function formatCurrency(
  amount: number,
  locale: string,
  options?: Intl.NumberFormatOptions,
) {
  const { numberLocale, currency } = getCurrencyConfig(locale);
  return new Intl.NumberFormat(numberLocale, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
    ...options,
  }).format(amount);
}

export function getCurrencySymbol(_locale: string) {
  return "€";
}

/** Converts mock strings like "$450 - $750" to euro amounts for either locale. */
export function formatPriceString(text: string, locale: string) {
  if (!text.includes("$") && !text.includes("€")) {
    return text;
  }

  return text.replace(/[€$]([\d,]+(?:\.\d+)?)/g, (_, numStr) => {
    const amount = Number(String(numStr).replace(/,/g, ""));
    return formatCurrency(amount, locale);
  });
}
