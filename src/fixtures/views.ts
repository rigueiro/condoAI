import type { QuotaPayment } from "@/types";
import type { Portfolio } from "@/lib/portfolio/types";
import { ownerDisplay } from "@/lib/portfolio/mappers";
import {
  mockDomainOwners,
  mockQuotaPayments,
  mockUnits,
  mockCondominiums,
} from "./domain";

export interface PaymentView {
  id: number;
  date: string;
  ownerId?: string;
  ownerName: string;
  property: string;
  propertyId?: string;
  unit: string;
  /** Issued quota face amount. */
  amount: number;
  /** Remaining open balance (0 when paid). */
  openAmount?: number;
  /** Cumulative amount already applied by receipts. */
  paidAmount?: number;
  paymentMethod: string;
  status: "completed" | "pending" | "failed" | "disputed";
  receiptNumber: string;
  timestamp: string;
  monthYear?: string;
  quotaStatus?: "paid" | "pending" | "overdue" | "partial";
  /** Collection hold — mirrors QuotaPayment.disputed for UI rows. */
  disputed?: boolean;
}

export const OWNER_AVATARS: Record<string, string> = {
  "1": "https://randomuser.me/api/portraits/women/32.jpg",
  "2": "https://randomuser.me/api/portraits/men/45.jpg",
  "3": "https://randomuser.me/api/portraits/women/28.jpg",
  "4": "https://randomuser.me/api/portraits/men/52.jpg",
  "5": "https://randomuser.me/api/portraits/women/35.jpg",
  "6": "https://randomuser.me/api/portraits/men/41.jpg",
  "7": "https://randomuser.me/api/portraits/men/33.jpg",
};

const ownerById = new Map(mockDomainOwners.map((o) => [o.id, o]));

/** Demo portfolio assembled from domain fixtures (tests / seeds only). */
export const mockPortfolio: Portfolio = {
  organization: null,
  condominiums: mockCondominiums,
  units: mockUnits,
  owners: mockDomainOwners,
  onboardingStep: "complete",
};

const QUOTA_TO_PAYMENT_STATUS: Record<
  QuotaPayment["status"],
  PaymentView["status"]
> = {
  paid: "completed",
  pending: "pending",
  overdue: "failed",
  partial: "pending",
};

/** UI payment row derived from QuotaPayment. */
export function toPaymentView(
  quota: QuotaPayment,
  index: number,
): PaymentView {
  const owner = ownerById.get(quota.ownerId);
  const display = owner ? ownerDisplay(mockPortfolio, owner) : undefined;
  const date =
    quota.paymentDate != null
      ? String(quota.paymentDate).slice(0, 10)
      : `${quota.monthYear}-01`;

  return {
    id: index + 1,
    date,
    ownerId: quota.ownerId,
    ownerName: owner?.fullName ?? "",
    property: display?.condominiumName ?? "",
    propertyId: display?.condominiumId,
    unit: display?.unitLabel ?? "",
    amount: quota.amount,
    paymentMethod: "Transferência bancária",
    status: QUOTA_TO_PAYMENT_STATUS[quota.status],
    receiptNumber: `RCP-${quota.monthYear.replace("-", "")}-${quota.id.toUpperCase()}`,
    timestamp: `${date}T10:30:00Z`,
    monthYear: quota.monthYear,
    quotaStatus: quota.status,
  };
}

export const mockPayments: PaymentView[] =
  mockQuotaPayments.map(toPaymentView);

export type { CondoStats, CollectionSummaryData } from "@/lib/portfolio/mappers";
