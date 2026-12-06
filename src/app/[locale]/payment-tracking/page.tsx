"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import CollectionSummary from "./components/collection-summary";
import PaymentHistoryTable from "./components/payment-history-table";
import PaymentFilters from "./components/payment-filters";
import RecordPaymentModal, {
  type RecordPaymentInitialValues,
} from "./components/record-payment-modal";
import BulkImportModal from "./components/bulk-import-modal";
import BankStatementModal from "./components/bank-statement-modal";
import BulkCollectionBar from "./components/bulk-collection-bar";
import { useExportPayments } from "./components/use-export-payments";

const CollectionAnalytics = dynamic(
  () => import("./components/collection-analytics"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[1200px] rounded-2xl bg-surface border border-border-light animate-pulse" />
    ),
  },
);
import Header from "@/components/ui/header";
import Breadcrumb from "@/components/ui/breadcrumb";
import Button from "@/components/ui/button";
import Icon from "@/components/icon";
import Toast, { type ToastTone } from "@/components/ui/toast";
import { Link } from "@/i18n/navigation";
import {
  isEscalationEligible,
  useCollections,
  useReminderCopy,
  type AccountReceipt,
  type ContactAttempt,
  type PaymentRow,
  type RecordPaymentInput,
  type SendResult,
} from "@/lib/collections";
import { quotaDueDate } from "@/lib/collections/ledger";
import {
  buildCollectionFromPortfolio,
  useActiveCondominium,
  usePortfolio,
} from "@/lib/portfolio";
import { useFinance } from "@/lib/finance";
import type { IssueOrdinaryInput } from "@/lib/collections/quota-run";
import MonthlyQuotaModal from "./components/monthly-quota-modal";
import ReceiptModal from "@/app/[locale]/owners-management/components/receipt-modal";
import { useManagerCan } from "@/lib/team";

function overdueDayCount(dueDate: string): number {
  const due = new Date(`${dueDate}T00:00:00`);
  const now = new Date();
  const startOfNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(
    0,
    Math.round((startOfNow.getTime() - due.getTime()) / (1000 * 60 * 60 * 24)),
  );
}

function isOpenQuota(payment: PaymentRow): boolean {
  return (
    payment.quotaStatus === "overdue" ||
    payment.quotaStatus === "pending" ||
    payment.quotaStatus === "partial" ||
    payment.status === "pending" ||
    payment.status === "failed"
  );
}

interface Filters {
  dateRange: { start: string; end: string };
  property: string;
  status: string;
  amountRange: { min: string; max: string };
  searchTerm: string;
}

function PaymentTrackingContent() {
  const t = useTranslations("paymentTracking");
  const tDash = useTranslations("dashboard.upcomingPayments");
  const tReceipt = useTranslations("currentAccount.receipt");
  const searchParams = useSearchParams();
  const focusOverdue = searchParams.get("focus") === "overdue";
  const { portfolio } = usePortfolio();
  const { activeId } = useActiveCondominium();
  const { budgets } = useFinance();
  const { can } = useManagerCan();
  const canRecord = can("recordPayment");
  const canWriteCollections = can("writeCollections");
  const reminderCopy = useReminderCopy();
  const exportPayments = useExportPayments();
  const {
    payments: paymentHistory,
    quotas,
    overdueItems,
    remindedIds,
    contactAttempts,
    digestSentToday,
    recordPayment,
    issueOrdinaryMonth,
    sendReminders,
    escalateOverdue,
    sendCollectionsDigest,
    setQuotasDisputed,
    receiptForQuota,
  } = useCollections();

  const [isRecordPaymentModalOpen, setIsRecordPaymentModalOpen] =
    useState(false);
  const [recordInitial, setRecordInitial] =
    useState<RecordPaymentInitialValues | null>(null);
  const [recordQuotaId, setRecordQuotaId] = useState<string | null>(null);
  const [isQuotaRunOpen, setIsQuotaRunOpen] = useState(false);
  const [isBulkImportModalOpen, setIsBulkImportModalOpen] = useState(false);
  const [isBankStatementOpen, setIsBankStatementOpen] = useState(false);
  const [selectedPayments, setSelectedPayments] = useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [digestBusy, setDigestBusy] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState<AccountReceipt | null>(
    null,
  );
  const [flash, setFlash] = useState<{
    message: string;
    tone: ToastTone;
  } | null>(null);
  const dismissFlash = useCallback(() => setFlash(null), []);
  const [filters, setFilters] = useState<Filters>(() => ({
    dateRange: { start: "", end: "" },
    property: "",
    status: focusOverdue ? "failed" : "",
    amountRange: { min: "", max: "" },
    searchTerm: "",
  }));

  useEffect(() => {
    if (!focusOverdue) return;
    const node = document.getElementById("payment-overdue");
    node?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [focusOverdue]);

  const attemptById = useMemo(() => {
    const map = new Map<string, ContactAttempt>();
    for (const attempt of contactAttempts) {
      map.set(attempt.quotaId, attempt);
    }
    return map;
  }, [contactAttempts]);

  const receiptParty = useMemo(() => {
    if (!viewingReceipt) return { ownerName: "", property: undefined, unit: undefined };
    const row = paymentHistory.find((p) => p.quotaId === viewingReceipt.quotaId);
    return {
      ownerName:
        row?.ownerName ??
        portfolio.owners.find((o) => o.id === viewingReceipt.ownerId)?.fullName ??
        "",
      property: row?.property,
      unit: row?.unit,
    };
  }, [viewingReceipt, paymentHistory, portfolio.owners]);

  const collectionData = useMemo(
    () => buildCollectionFromPortfolio(portfolio, quotas),
    [portfolio, quotas],
  );

  const openRecordModal = (payment?: PaymentRow) => {
    if (payment) {
      setRecordQuotaId(payment.quotaId);
      setRecordInitial({
        ownerId: payment.ownerId,
        amount: payment.openAmount ?? payment.amount,
        notes: payment.monthYear
          ? tDash("recordNotes", { month: payment.monthYear })
          : undefined,
      });
    } else {
      setRecordQuotaId(null);
      setRecordInitial(null);
    }
    setIsRecordPaymentModalOpen(true);
  };

  const closeRecordModal = () => {
    setIsRecordPaymentModalOpen(false);
    setRecordInitial(null);
    setRecordQuotaId(null);
  };

  const handleRecordPayment = async (paymentData: RecordPaymentInput) => {
    const result = await recordPayment({
      ...paymentData,
      quotaId: recordQuotaId ?? paymentData.quotaId,
    });
    const ownerName =
      paymentHistory.find((p) => p.ownerId === paymentData.ownerId)
        ?.ownerName ??
      portfolio.owners.find((o) => o.id === paymentData.ownerId)?.fullName ??
      paymentData.ownerId;
    setFlash({
      message: result
        ? tDash("paymentRecorded", { name: ownerName })
        : tDash("paymentRecordedGeneric"),
      tone: "success",
    });
    closeRecordModal();
    setSelectedPayments([]);
    if (result?.receipt) setViewingReceipt(result.receipt);
  };

  const flashForSendResult = (
    result: SendResult,
    kind: "reminder" | "escalation",
  ) => {
    if (!result.sent) {
      setFlash({
        message:
          result.reason === "already-contacted"
            ? tDash("alreadyContacted")
            : tDash("reminderNoContact"),
        tone: "warning",
      });
      return;
    }
    const channel =
      result.channel === "sms" ? tDash("channel.sms") : tDash("channel.email");
    if (kind === "escalation") {
      setFlash({
        message:
          result.count === 1
            ? tDash("escalationSentOne", { channel })
            : tDash("escalationSentMany", { count: result.count, channel }),
        tone: "success",
      });
      return;
    }
    setFlash({
      message:
        result.count === 1
          ? tDash("reminderSentOne", { channel })
          : tDash("reminderSentMany", { count: result.count, channel }),
      tone: "success",
    });
  };

  const handleBulkImported = (result: {
    imported: number;
    failed: number;
  }) => {
    setIsBulkImportModalOpen(false);
    if (result.imported === 0 && result.failed > 0) {
      setFlash({
        message: t("bulkImportResultFailed", { failed: result.failed }),
        tone: "warning",
      });
      return;
    }
    setFlash({
      message:
        result.failed > 0
          ? t("bulkImportResultPartial", {
              imported: result.imported,
              failed: result.failed,
            })
          : t("bulkImportResultOk", { imported: result.imported }),
      tone: result.failed > 0 ? "warning" : "success",
    });
  };

  const handleBankImported = (result: {
    imported: number;
    failed: number;
    skipped: number;
  }) => {
    setIsBankStatementOpen(false);
    if (result.imported === 0 && result.failed > 0) {
      setFlash({
        message: t("bankStatementResultFailed", { failed: result.failed }),
        tone: "warning",
      });
      return;
    }
    setFlash({
      message:
        result.failed > 0
          ? t("bankStatementResultPartial", {
              imported: result.imported,
              failed: result.failed,
              skipped: result.skipped,
            })
          : t("bankStatementResultOk", {
              imported: result.imported,
              skipped: result.skipped,
            }),
      tone: result.failed > 0 ? "warning" : "success",
    });
  };

  const filteredPayments = useMemo(() => {
    const property = filters.property.toLowerCase();
    const term = filters.searchTerm.toLowerCase();
    const { start, end } = filters.dateRange;
    const min = filters.amountRange.min ? parseFloat(filters.amountRange.min) : null;
    const max = filters.amountRange.max ? parseFloat(filters.amountRange.max) : null;

    return paymentHistory.filter((payment) => {
      if (filters.status && payment.status !== filters.status) return false;
      if (start && payment.date < start) return false;
      if (end && payment.date > end) return false;
      const filterAmount =
        payment.status === "completed"
          ? payment.amount
          : (payment.openAmount ?? payment.amount);
      if (min !== null && filterAmount < min) return false;
      if (max !== null && filterAmount > max) return false;
      const paymentProperty = payment.property.toLowerCase();
      if (property && !paymentProperty.includes(property)) return false;
      return (
        !term ||
        payment.ownerName.toLowerCase().includes(term) ||
        paymentProperty.includes(term) ||
        payment.unit.toLowerCase().includes(term)
      );
    });
  }, [paymentHistory, filters]);

  const selectedPaymentIds = useMemo(
    () => new Set(selectedPayments),
    [selectedPayments],
  );

  const selectedRows = useMemo(
    () => filteredPayments.filter((p) => selectedPaymentIds.has(p.id)),
    [filteredPayments, selectedPaymentIds],
  );

  const selectedOpenRows = useMemo(
    () => selectedRows.filter(isOpenQuota),
    [selectedRows],
  );

  const chaseableRows = useMemo(
    () =>
      selectedOpenRows.filter(
        (p) => !(p.disputed || p.status === "disputed"),
      ),
    [selectedOpenRows],
  );

  const bulkReminderIds = useMemo(
    () =>
      chaseableRows
        .filter((p) => !remindedIds.has(p.quotaId))
        .map((p) => p.quotaId),
    [chaseableRows, remindedIds],
  );

  const bulkEscalationIds = useMemo(
    () =>
      chaseableRows
        .filter((p) => {
          const due = p.monthYear ? quotaDueDate(p.monthYear) : p.date;
          return isEscalationEligible(
            attemptById.get(p.quotaId),
            overdueDayCount(due),
          );
        })
        .map((p) => p.quotaId),
    [chaseableRows, attemptById],
  );

  const handlePaymentSelect = (paymentId: number, isSelected: boolean) => {
    setSelectedPayments((prev) =>
      isSelected ? [...prev, paymentId] : prev.filter((id) => id !== paymentId),
    );
  };

  const handleSelectAll = (isSelected: boolean) => {
    setSelectedPayments(
      isSelected ? filteredPayments.map((payment) => payment.id) : [],
    );
  };

  const handleSendReminder = (payment: PaymentRow) => {
    if (payment.disputed || payment.status === "disputed") {
      setFlash({ message: t("disputedHeld"), tone: "warning" });
      return;
    }
    if (
      payment.quotaStatus !== "overdue" &&
      payment.quotaStatus !== "pending" &&
      payment.quotaStatus !== "partial"
    ) {
      setFlash({ message: tDash("reminderNoContact"), tone: "warning" });
      return;
    }
    flashForSendResult(sendReminders([payment.quotaId], reminderCopy), "reminder");
  };

  const handleToggleDisputed = async (payment: PaymentRow) => {
    if (payment.status === "completed" || payment.quotaStatus === "paid") {
      return;
    }
    const nextDisputed = !(payment.disputed || payment.status === "disputed");
    const ok = await setQuotasDisputed([payment.quotaId], nextDisputed);
    setFlash({
      message: ok
        ? nextDisputed
          ? t("disputedMarked")
          : t("disputedCleared")
        : t("disputedFailed"),
      tone: ok ? "success" : "warning",
    });
  };

  const handleBulkRemind = async () => {
    if (bulkReminderIds.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    await new Promise((resolve) => setTimeout(resolve, 200));
    flashForSendResult(sendReminders(bulkReminderIds, reminderCopy), "reminder");
    setBulkBusy(false);
  };

  const handleBulkEscalate = async () => {
    if (bulkEscalationIds.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    await new Promise((resolve) => setTimeout(resolve, 200));
    flashForSendResult(
      escalateOverdue(bulkEscalationIds, reminderCopy),
      "escalation",
    );
    setBulkBusy(false);
  };

  const handleEscalateRow = (payment: PaymentRow) => {
    if (payment.disputed || payment.status === "disputed") {
      setFlash({ message: t("disputedHeld"), tone: "warning" });
      return;
    }
    flashForSendResult(
      escalateOverdue([payment.quotaId], reminderCopy),
      "escalation",
    );
  };

  const handleSendDigest = async () => {
    if (digestBusy || digestSentToday || overdueItems.length === 0) return;
    setDigestBusy(true);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const result = sendCollectionsDigest(reminderCopy);
    setDigestBusy(false);
    if (!result.sent) {
      setFlash({
        message:
          result.reason === "empty"
            ? tDash("digestEmpty")
            : tDash("digestFailed"),
        tone: "warning",
      });
      return;
    }
    setFlash({
      message: tDash("digestSent", { count: result.count }),
      tone: "success",
    });
  };

  const handleBulkRecord = () => {
    const payment = selectedOpenRows[0];
    if (!payment || selectedOpenRows.length !== 1) return;
    openRecordModal(payment);
  };

  const handleExportPayments = (payments: PaymentRow[], filename: string) => {
    if (payments.length === 0) {
      setFlash({ message: t("export.empty"), tone: "warning" });
      return;
    }
    exportPayments(payments, filename);
    setFlash({
      message: t("export.done", { count: payments.length }),
      tone: "success",
    });
  };

  const handleIssueOrdinary = async (input: IssueOrdinaryInput) => {
    const result = await issueOrdinaryMonth(input);
    if (result.ok) {
      setFlash({
        message: t("quotaRun.issued", {
          count: result.result.issued,
          month: result.result.monthYear,
        }),
        tone: "success",
      });
      return true;
    }
    setFlash({
      message:
        result.code === "noApprovedBudget"
          ? t("quotaRun.validation.noApprovedBudget")
          : result.code === "alreadyIssued"
            ? t("quotaRun.alreadyIssuedAll")
            : result.code === "noBilledOwners"
              ? t("quotaRun.validation.noOwners")
              : t("quotaRun.issueFailed"),
      tone: "warning",
    });
    return false;
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="px-6 pb-8">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <Breadcrumb />

          <div className="mb-8">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-text-primary mb-2">
                {t("title")}
              </h1>
              <p className="text-text-secondary">{t("subtitle")}</p>
              <p className="mt-2 text-sm">
                <Link
                  href="/finance"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  {t("crossLinkFinance")}
                  <Icon name="ArrowRight" size={14} />
                </Link>
              </p>
            </div>
            <div className="mt-4 flex flex-nowrap items-center gap-2 overflow-x-auto pb-1">
              {canWriteCollections && (
                <Button
                  variant="outline"
                  size="sm"
                  iconName="CalendarPlus"
                  onClick={() => setIsQuotaRunOpen(true)}
                  className="shrink-0"
                >
                  {t("quotaRun.issue")}
                </Button>
              )}
              {canRecord && (
                <Button
                  variant="outline"
                  size="sm"
                  iconName="Upload"
                  onClick={() => setIsBulkImportModalOpen(true)}
                  className="shrink-0"
                >
                  {t("bulkImport")}
                </Button>
              )}
              {canRecord && (
                <Button
                  variant="outline"
                  size="sm"
                  iconName="Landmark"
                  onClick={() => setIsBankStatementOpen(true)}
                  className="shrink-0"
                >
                  {t("bankStatement")}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                iconName="Download"
                onClick={() =>
                  handleExportPayments(
                    filteredPayments,
                    "payments-report.csv",
                  )
                }
                className="shrink-0"
              >
                {t("exportReport")}
              </Button>
              {canWriteCollections && (
                <Button
                  variant="outline"
                  size="sm"
                  iconName="Mail"
                  disabled={
                    digestBusy || digestSentToday || overdueItems.length === 0
                  }
                  loading={digestBusy}
                  onClick={() => void handleSendDigest()}
                  className="shrink-0"
                  title={
                    digestSentToday
                      ? tDash("digestSentToday")
                      : t("collectionsDigestHint", {
                          count: overdueItems.length,
                        })
                  }
                >
                  {digestSentToday
                    ? t("collectionsDigestSent")
                    : t("collectionsDigest")}
                </Button>
              )}
              {canRecord && (
                <Button
                  size="sm"
                  iconName="Plus"
                  onClick={() => openRecordModal()}
                  className="shrink-0 text-white"
                >
                  {t("recordPayment")}
                </Button>
              )}
            </div>
          </div>

          <CollectionSummary collectionData={collectionData} />

          <div
            id="payment-overdue"
            className="grid grid-cols-1 xl:grid-cols-12 gap-8 mt-8 scroll-mt-24"
          >
            <div className="xl:col-span-8 space-y-6">
              <PaymentFilters
                filters={filters}
                onFiltersChange={setFilters}
              />

              {selectedPayments.length > 0 && (
                <BulkCollectionBar
                  selectedCount={selectedPayments.length}
                  reminderCount={
                    canWriteCollections ? bulkReminderIds.length : 0
                  }
                  escalationCount={
                    canWriteCollections ? bulkEscalationIds.length : 0
                  }
                  canRecord={canRecord && selectedOpenRows.length === 1}
                  isBusy={bulkBusy}
                  onRemind={
                    canWriteCollections
                      ? () => void handleBulkRemind()
                      : () => undefined
                  }
                  onEscalate={
                    canWriteCollections
                      ? () => void handleBulkEscalate()
                      : () => undefined
                  }
                  onRecord={canRecord ? handleBulkRecord : () => undefined}
                  onExport={() =>
                    handleExportPayments(
                      selectedRows,
                      "payments-selected.csv",
                    )
                  }
                  onClear={() => setSelectedPayments([])}
                />
              )}

              <PaymentHistoryTable
                payments={filteredPayments}
                selectedPayments={selectedPaymentIds}
                onPaymentSelect={handlePaymentSelect}
                onSelectAll={handleSelectAll}
                onViewReceipt={(payment) => {
                  const receipt = receiptForQuota(payment.quotaId);
                  if (!receipt) {
                    setFlash({
                      message: tReceipt("notIssued"),
                      tone: "warning",
                    });
                    return;
                  }
                  setViewingReceipt(receipt);
                }}
                onSendReminder={
                  canWriteCollections ? handleSendReminder : undefined
                }
                onRecordPayment={
                  canRecord
                    ? (payment) => openRecordModal(payment)
                    : undefined
                }
                onEscalate={
                  canWriteCollections ? handleEscalateRow : undefined
                }
                onMarkDisputed={
                  canWriteCollections
                    ? (payment) => {
                        void handleToggleDisputed(payment);
                      }
                    : undefined
                }
              />
            </div>

            <div className="xl:col-span-4">
              <CollectionAnalytics
                collectionData={collectionData}
                paymentHistory={filteredPayments}
              />
            </div>
          </div>
        </div>

        {isQuotaRunOpen && (
          <MonthlyQuotaModal
            condominiums={portfolio.condominiums}
            units={portfolio.units}
            owners={portfolio.owners}
            budgets={budgets}
            quotas={quotas}
            defaultCondominiumId={activeId ?? portfolio.condominiums[0]?.id}
            onClose={() => setIsQuotaRunOpen(false)}
            onIssue={handleIssueOrdinary}
          />
        )}

        <RecordPaymentModal
          isOpen={isRecordPaymentModalOpen}
          onClose={closeRecordModal}
          onSubmit={handleRecordPayment}
          initialValues={recordInitial}
        />

        <BulkImportModal
          isOpen={isBulkImportModalOpen}
          onClose={() => setIsBulkImportModalOpen(false)}
          onImported={handleBulkImported}
        />

        <BankStatementModal
          isOpen={isBankStatementOpen}
          onClose={() => setIsBankStatementOpen(false)}
          onImported={handleBankImported}
        />

        <ReceiptModal
          receipt={viewingReceipt}
          ownerName={receiptParty.ownerName}
          property={receiptParty.property}
          unit={receiptParty.unit}
          onClose={() => setViewingReceipt(null)}
        />

        {flash && (
          <Toast
            message={flash.message}
            tone={flash.tone}
            onDismiss={dismissFlash}
          />
        )}
      </main>
    </div>
  );
}

export default function PaymentTracking() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background">
          <Header />
          <div className="mx-auto max-w-7xl px-6 py-8">
            <div className="h-40 rounded-lg border border-border-light bg-surface" />
          </div>
        </div>
      }
    >
      <PaymentTrackingContent />
    </Suspense>
  );
}
