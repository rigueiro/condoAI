"use client";

import React, { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import Button from "@/components/ui/button";
import Icon from "@/components/icon";
import Select from "@/components/ui/select";
import { useUser } from "@/lib/auth";
import { usePortfolio } from "@/lib/portfolio";
import { useCollections } from "@/lib/collections";
import { EMPTY_COLLECTIONS } from "@/lib/collections/types";
import {
  bankMatchReasonMessageKey,
  bankMatchToPayment,
  detectBankStatementFormat,
  guessBankCsvColumnMap,
  matchBankTransactions,
  parseBankCsv,
  parseBankCsvHeader,
  parseCamt053,
  parseMt940,
  withBankMatchOwner,
  type BankCsvColumnMap,
  type BankStatementFormat,
  type BankTxnMatch,
  type MatchConfidence,
} from "@/lib/collections/bank-statement";

type RowAction = "apply" | "skip";
type ReviewFilter = "all" | "needsReview" | "apply" | "skip" | "imported";

type ReviewRow = BankTxnMatch & {
  action: RowAction;
  selectedOwnerId: string;
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onImported: (result: {
    imported: number;
    failed: number;
    skipped: number;
  }) => void;
};

function mapStorageKey(email: string) {
  return `condoai.bankCsvMap.${email.trim().toLowerCase()}`;
}

function needsReview(row: ReviewRow): boolean {
  return (
    row.confidence === "weak" ||
    (row.confidence === "none" && row.reason !== "alreadyImported")
  );
}

function BankStatementModal({ isOpen, onClose, onImported }: Props) {
  const t = useTranslations("paymentTracking.bankStatementModal");
  const { formatCurrency } = useFormatCurrency();
  const user = useUser();
  const { portfolio } = usePortfolio();
  const {
    quotas,
    charges,
    receipts,
    certificates,
    agreements,
    ownersWithBalances,
    recordPaymentsBatch,
  } = useCollections();

  const [step, setStep] = useState<"upload" | "map" | "review">("upload");
  const [fileName, setFileName] = useState<string | null>(null);
  const [rawText, setRawText] = useState<string | null>(null);
  const [format, setFormat] = useState<BankStatementFormat | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [columnMap, setColumnMap] = useState<BankCsvColumnMap>({
    date: 0,
    amount: 1,
    description: 2,
  });
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const collectionsSnapshot = useMemo(
    () => ({
      ...EMPTY_COLLECTIONS,
      quotas,
      charges,
      receipts,
      certificates,
      agreements,
    }),
    [quotas, charges, receipts, certificates, agreements],
  );

  const confidenceLabel = (c: MatchConfidence) =>
    c === "strong"
      ? t("confidenceStrong")
      : c === "weak"
        ? t("confidenceWeak")
        : t("confidenceNone");

  const reasonLabel = (reason: string | undefined) => {
    const key = bankMatchReasonMessageKey(reason);
    if (!key) return reason ?? "";
    return t(`reasons.${key}` as Parameters<typeof t>[0]);
  };

  const reset = () => {
    setStep("upload");
    setFileName(null);
    setRawText(null);
    setFormat(null);
    setCsvHeaders([]);
    setRows([]);
    setReviewFilter("all");
    setError(null);
    setIsProcessing(false);
    setDragActive(false);
  };

  const handleClose = () => {
    if (isProcessing) return;
    reset();
    onClose();
  };

  const buildReview = (matches: BankTxnMatch[]): ReviewRow[] =>
    matches.map((match) => ({
      ...match,
      action:
        match.confidence === "strong"
          ? ("apply" as const)
          : ("skip" as const),
      selectedOwnerId: match.ownerId ?? "",
    }));

  const runMatchFromParsed = (
    txns: ReturnType<typeof parseMt940>,
  ) => {
    if (txns.length === 0) {
      setError(t("noCredits"));
      setStep("upload");
      return;
    }
    const matches = matchBankTransactions(
      txns,
      portfolio,
      collectionsSnapshot,
    );
    setRows(buildReview(matches));
    setReviewFilter("all");
    setStep("review");
  };

  const runMatchFromCsv = (text: string, map: BankCsvColumnMap) => {
    const txns = parseBankCsv(text, map);
    if (txns.length === 0) {
      setError(t("noCredits"));
      return;
    }
    if (user?.email) {
      try {
        window.localStorage.setItem(
          mapStorageKey(user.email),
          JSON.stringify(map),
        );
      } catch {
        /* ignore */
      }
    }
    const matches = matchBankTransactions(
      txns,
      portfolio,
      collectionsSnapshot,
    );
    setRows(buildReview(matches));
    setReviewFilter("all");
    setStep("review");
  };

  const handleFile = async (file: File) => {
    const name = file.name.toLowerCase();
    const okType =
      file.type === "text/csv" ||
      file.type === "text/plain" ||
      file.type === "text/xml" ||
      file.type === "application/xml" ||
      name.endsWith(".csv") ||
      name.endsWith(".sta") ||
      name.endsWith(".mt940") ||
      name.endsWith(".xml") ||
      name.endsWith(".txt");
    if (!okType) {
      setError(t("fileType"));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(t("fileTooLarge"));
      return;
    }
    setError(null);
    setFileName(file.name);
    const text = await file.text();
    setRawText(text);
    const detected = detectBankStatementFormat(text);
    setFormat(detected);
    if (detected === "mt940") {
      runMatchFromParsed(parseMt940(text));
      return;
    }
    if (detected === "camt053") {
      runMatchFromParsed(parseCamt053(text));
      return;
    }
    const { headers } = parseBankCsvHeader(text);
    setCsvHeaders(headers);
    let map: BankCsvColumnMap = {
      date: 0,
      amount: 1,
      description: 2,
    };
    const guessed = guessBankCsvColumnMap(headers);
    if (
      guessed.date != null &&
      guessed.amount != null &&
      guessed.description != null
    ) {
      map = {
        date: guessed.date,
        amount: guessed.amount,
        description: guessed.description,
        iban: guessed.iban ?? null,
        reference: guessed.reference ?? null,
      };
    }
    if (user?.email) {
      try {
        const raw = window.localStorage.getItem(mapStorageKey(user.email));
        if (raw) {
          const saved = JSON.parse(raw) as BankCsvColumnMap;
          if (
            typeof saved.date === "number" &&
            typeof saved.amount === "number" &&
            typeof saved.description === "number"
          ) {
            map = saved;
          }
        }
      } catch {
        /* ignore */
      }
    }
    setColumnMap(map);
    setStep("map");
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) void handleFile(e.dataTransfer.files[0]);
  };

  const updateRow = (index: number, patch: Partial<ReviewRow>) => {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  };

  const handleOwnerChange = (index: number, ownerId: string) => {
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        const next = withBankMatchOwner(row, ownerId, collectionsSnapshot);
        return {
          ...next,
          selectedOwnerId: ownerId,
          action: ownerId ? ("apply" as const) : ("skip" as const),
        };
      }),
    );
  };

  const applyCount = rows.filter((r) => r.action === "apply").length;
  const skipCount = rows.length - applyCount;
  const weakSuggestedCount = rows.filter(
    (r) => r.confidence === "weak" && r.selectedOwnerId,
  ).length;
  const unresolvedNoneCount = rows.filter(
    (r) => r.confidence === "none" && r.action !== "skip",
  ).length;
  const needsReviewCount = rows.filter(needsReview).length;

  const visibleRows = useMemo(() => {
    return rows
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => {
        if (reviewFilter === "all") return true;
        if (reviewFilter === "needsReview") return needsReview(row);
        if (reviewFilter === "apply") return row.action === "apply";
        if (reviewFilter === "skip") return row.action === "skip";
        return row.reason === "alreadyImported";
      });
  }, [rows, reviewFilter]);

  const applyWeakSuggestions = () => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.confidence !== "weak" || !row.selectedOwnerId) return row;
        const next = withBankMatchOwner(
          row,
          row.selectedOwnerId,
          collectionsSnapshot,
        );
        return {
          ...next,
          selectedOwnerId: row.selectedOwnerId,
          action: "apply" as const,
        };
      }),
    );
    setReviewFilter("apply");
  };

  const skipUnresolved = () => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.confidence !== "none") return row;
        if (row.reason === "alreadyImported") {
          return { ...row, action: "skip" as const };
        }
        if (!row.selectedOwnerId) {
          return { ...row, action: "skip" as const };
        }
        return row;
      }),
    );
  };

  const handleConfirm = async () => {
    const payments = rows
      .filter((r) => r.action === "apply" && r.selectedOwnerId)
      .map((r) =>
        bankMatchToPayment(r, r.selectedOwnerId, collectionsSnapshot),
      );

    if (payments.length === 0) {
      setError(t("nothingToApply"));
      return;
    }

    setIsProcessing(true);
    setError(null);
    try {
      const result = await recordPaymentsBatch({
        payments,
        idempotencyKey: fileName
          ? `bank:${fileName}:${payments.length}:${payments[0]?.paymentDate}`
          : undefined,
      });
      if (!result) {
        setError(t("importFailed"));
        return;
      }
      onImported({
        imported: result.imported,
        failed: result.failed,
        skipped: skipCount,
      });
      reset();
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-1001 p-4">
      <div className="bg-surface rounded-lg shadow-xl w-full max-w-5xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-border-light">
          <div>
            <h2 className="text-xl font-semibold text-text-primary">
              {t("title")}
            </h2>
            <p className="text-sm text-text-secondary mt-1">{t("subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isProcessing}
            className="p-2 text-text-secondary hover:text-text-primary transition-smooth disabled:opacity-50"
          >
            <Icon name="X" size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {error ? <p className="text-sm text-error">{error}</p> : null}

          {step === "upload" ? (
            <div
              className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-all ${
                dragActive
                  ? "border-primary bg-primary-50"
                  : "border-border-medium hover:border-primary"
              }`}
              onDragEnter={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragOver={(e) => e.preventDefault()}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt,.sta,.mt940,.xml,text/csv,text/plain,text/xml,application/xml"
                className="absolute inset-0 opacity-0 cursor-pointer"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
                }}
              />
              <Icon
                name="Upload"
                size={32}
                className="mx-auto text-primary mb-3"
              />
              <p className="text-lg font-medium text-text-primary">
                {t("dropTitle")}
              </p>
              <p className="text-sm text-text-secondary mt-1">{t("dropHint")}</p>
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={() => fileInputRef.current?.click()}
              >
                {t("selectFile")}
              </Button>
            </div>
          ) : null}

          {step === "map" && format === "csv" ? (
            <div className="space-y-4">
              <p className="text-sm text-text-secondary">
                {t("mapHint", { file: fileName ?? "" })}
              </p>
              {(
                [
                  ["date", t("colDate")],
                  ["amount", t("colAmount")],
                  ["description", t("colDescription")],
                  ["iban", t("colIban")],
                  ["reference", t("colReference")],
                ] as const
              ).map(([key, label]) => (
                <div
                  key={key}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center"
                >
                  <label className="text-sm font-medium text-text-primary">
                    {label}
                    {key !== "iban" && key !== "reference" ? (
                      <span className="text-error"> *</span>
                    ) : null}
                  </label>
                  <div className="sm:col-span-2">
                    <Select
                      value={
                        columnMap[key] == null || columnMap[key] < 0
                          ? ""
                          : String(columnMap[key])
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        setColumnMap((prev) => ({
                          ...prev,
                          [key]:
                            v === ""
                              ? key === "iban" || key === "reference"
                                ? null
                                : prev[key]
                              : Number(v),
                        }));
                      }}
                    >
                      {(key === "iban" || key === "reference") && (
                        <option value="">{t("colUnused")}</option>
                      )}
                      {csvHeaders.map((header, index) => (
                        <option
                          key={`${header}-${index}`}
                          value={String(index)}
                        >
                          {header || t("colEmpty", { index: index + 1 })}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              ))}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    reset();
                  }}
                >
                  {t("back")}
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    if (
                      columnMap.date == null ||
                      columnMap.amount == null ||
                      columnMap.description == null
                    ) {
                      setError(t("mapRequired"));
                      return;
                    }
                    if (rawText) runMatchFromCsv(rawText, columnMap);
                  }}
                >
                  {t("continue")}
                </Button>
              </div>
            </div>
          ) : null}

          {step === "review" ? (
            <div className="space-y-4">
              <div className="flex flex-nowrap items-center gap-3 overflow-x-auto pb-1 text-sm text-text-secondary">
                <span className="shrink-0">
                  {t("summaryTotal", { count: rows.length })}
                </span>
                <span className="shrink-0 text-success">
                  {t("summaryApply", { count: applyCount })}
                </span>
                <span className="shrink-0">
                  {t("summarySkip", { count: skipCount })}
                </span>
                {needsReviewCount > 0 ? (
                  <span className="shrink-0 text-warning">
                    {t("summaryNeedsReview", { count: needsReviewCount })}
                  </span>
                ) : null}
                {fileName ? (
                  <span className="shrink-0 font-mono text-xs">{fileName}</span>
                ) : null}
              </div>

              <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1">
                <Select
                  value={reviewFilter}
                  aria-label={t("filterLabel")}
                  onChange={(e) =>
                    setReviewFilter(e.target.value as ReviewFilter)
                  }
                  className="shrink-0 w-auto min-w-[10rem]"
                >
                  <option value="all">{t("filterAll")}</option>
                  <option value="needsReview">
                    {t("filterNeedsReview", { count: needsReviewCount })}
                  </option>
                  <option value="apply">{t("filterApply")}</option>
                  <option value="skip">{t("filterSkip")}</option>
                  <option value="imported">{t("filterImported")}</option>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  disabled={weakSuggestedCount === 0}
                  onClick={applyWeakSuggestions}
                >
                  {t("applyWeakSuggestions", { count: weakSuggestedCount })}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  disabled={unresolvedNoneCount === 0}
                  onClick={skipUnresolved}
                >
                  {t("skipUnresolved")}
                </Button>
              </div>

              <div className="border border-border-light rounded-lg overflow-x-auto max-h-[50vh]">
                <table className="min-w-full text-sm">
                  <thead className="bg-secondary-25 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left">{t("colDate")}</th>
                      <th className="px-3 py-2 text-left">{t("colAmount")}</th>
                      <th className="px-3 py-2 text-left">
                        {t("colDescription")}
                      </th>
                      <th className="px-3 py-2 text-left">
                        {t("colConfidence")}
                      </th>
                      <th className="px-3 py-2 text-left">{t("colReason")}</th>
                      <th className="px-3 py-2 text-left">{t("colOwner")}</th>
                      <th className="px-3 py-2 text-left">{t("colAction")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-light">
                    {visibleRows.map(({ row, index }) => {
                      const imported = row.reason === "alreadyImported";
                      const suggested =
                        row.confidence === "weak" && Boolean(row.selectedOwnerId);
                      return (
                        <tr
                          key={row.txn.id}
                          className={
                            imported
                              ? "bg-secondary-25 text-text-secondary"
                              : suggested
                                ? "bg-warning-50/40"
                                : undefined
                          }
                        >
                          <td className="px-3 py-2 whitespace-nowrap">
                            {row.txn.date}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap font-medium">
                            {formatCurrency(row.txn.amount)}
                          </td>
                          <td
                            className="px-3 py-2 max-w-xs truncate"
                            title={row.txn.description}
                          >
                            {row.txn.description}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {imported
                              ? t("confidenceImported")
                              : confidenceLabel(row.confidence)}
                          </td>
                          <td
                            className="px-3 py-2 max-w-[12rem] truncate text-text-secondary"
                            title={reasonLabel(row.reason)}
                          >
                            {reasonLabel(row.reason) || "—"}
                          </td>
                          <td className="px-3 py-2 min-w-[12rem]">
                            <Select
                              value={row.selectedOwnerId}
                              disabled={row.action === "skip" || imported}
                              onChange={(e) =>
                                handleOwnerChange(index, e.target.value)
                              }
                            >
                              <option value="">{t("selectOwner")}</option>
                              {ownersWithBalances.map((o) => (
                                <option key={o.owner.id} value={o.owner.id}>
                                  {o.owner.fullName} ({o.unitLabel})
                                </option>
                              ))}
                            </Select>
                          </td>
                          <td className="px-3 py-2">
                            <Select
                              value={row.action}
                              disabled={imported}
                              onChange={(e) =>
                                updateRow(index, {
                                  action: e.target.value as RowAction,
                                })
                              }
                            >
                              <option value="apply">{t("actionApply")}</option>
                              <option value="skip">{t("actionSkip")}</option>
                            </Select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {visibleRows.length === 0 ? (
                  <p className="p-4 text-sm text-text-secondary text-center">
                    {t("filterEmpty")}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isProcessing}
                  onClick={() => {
                    if (format === "csv") setStep("map");
                    else reset();
                  }}
                >
                  {t("back")}
                </Button>
                <Button
                  type="button"
                  loading={isProcessing}
                  disabled={applyCount === 0}
                  iconName="Check"
                  onClick={handleConfirm}
                >
                  {t("confirm", { count: applyCount })}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default BankStatementModal;
