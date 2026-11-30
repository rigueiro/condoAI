"use client";

import { useTranslations } from "next-intl";
import StatusBadge, { type StatusTone } from "@/components/ui/status-badge";
import { paymentStatusLabel, type PaymentStatus } from "./types";

const TONE: Record<Exclude<PaymentStatus, "">, StatusTone> = {
  current: "success",
  pending: "warning",
  overdue: "error",
  agreement: "primary",
};

/** The one place that turns an owner's payment status into a labelled badge. */
export default function PaymentStatusBadge({
  status,
}: {
  status: PaymentStatus;
}) {
  const t = useTranslations("ownersManagement.status");
  const label = paymentStatusLabel(status);
  return <StatusBadge tone={TONE[label]}>{t(label)}</StatusBadge>;
}
