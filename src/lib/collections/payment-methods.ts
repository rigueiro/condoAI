"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";

/**
 * Payment methods are stored as stable English codes (they are persisted on
 * receipts and used as chart keys). They must never be shown as-is: translate
 * them through `paymentTracking.paymentMethods`.
 */
export const PAYMENT_METHOD_KEYS = {
  "Bank Transfer": "bankTransfer",
  "Credit Card": "creditCard",
  Check: "check",
  Cash: "cash",
  Online: "online",
  "Online Payment": "onlinePayment",
} as const;

export type PaymentMethodKey =
  (typeof PAYMENT_METHOD_KEYS)[keyof typeof PAYMENT_METHOD_KEYS];

export function paymentMethodKey(method: string): PaymentMethodKey | undefined {
  return (PAYMENT_METHOD_KEYS as Record<string, PaymentMethodKey>)[method];
}

/** Translate a stored payment method; unknown free-text values pass through. */
export function usePaymentMethodLabel(): (method: string) => string {
  const t = useTranslations("paymentTracking.paymentMethods");
  return useCallback(
    (method: string) => {
      const key = paymentMethodKey(method);
      return key ? t(key) : method;
    },
    [t],
  );
}
