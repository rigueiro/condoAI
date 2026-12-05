"use client";

import React, { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import { usePaymentMethodLabel } from "@/lib/collections/payment-methods";
import Button from "@/components/ui/button";
import Icon from "@/components/icon";
import { usePortfolio } from "@/lib/portfolio";
import { useCollections } from "@/lib/collections";
import {
  buildPaymentImportTemplateCsv,
  validatePaymentImportCsv,
  type PaymentImportErrorCode,
  type PaymentImportValidation,
} from "@/lib/collections/payment-import";
import {
  EMPTY_COLLECTIONS,
  type RecordPaymentInput,
} from "@/lib/collections/types";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onImported: (result: {
    imported: number;
    failed: number;
  }) => void;
};

function BulkImportModal({ isOpen, onClose, onImported }: Props) {
  const t = useTranslations("paymentTracking.bulkImportModal");
  const { formatCurrency } = useFormatCurrency();
  const translateMethod = usePaymentMethodLabel();
  const { portfolio } = usePortfolio();
  const {
    quotas,
    charges,
    receipts,
    certificates,
    agreements,
    recordPaymentsBatch,
  } = useCollections();

  const [dragActive, setDragActive] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [validation, setValidation] = useState<PaymentImportValidation | null>(
    null,
  );
  const [step, setStep] = useState(1);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const errorMessage = (code: PaymentImportErrorCode) =>
    t(`validation.${code}` as "validation.invalidAmount");

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
    if (e.type === "dragleave") setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) handleFile(e.target.files[0]);
  };

  const handleFile = async (file: File) => {
    if (file.type !== "text/csv" && !file.name.endsWith(".csv")) {
      setFileError(t("csvOnly"));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFileError(t("fileTooLarge"));
      return;
    }
    setFileError(null);
    setUploadedFile(file);
    await validateFile(file);
  };

  const validateFile = async (file: File) => {
    setIsProcessing(true);
    setStep(2);
    try {
      const text = await file.text();
      const result = validatePaymentImportCsv(text, portfolio, {
        ...EMPTY_COLLECTIONS,
        quotas,
        charges,
        receipts,
        certificates,
        agreements,
      });
      setValidation(result);
      setStep(3);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSubmit = async () => {
    if (!validation || validation.payments.length === 0) return;
    setIsProcessing(true);
    try {
      const payments: RecordPaymentInput[] = validation.payments;
      const result = await recordPaymentsBatch({
        payments,
        idempotencyKey: uploadedFile
          ? `csv:${uploadedFile.name}:${uploadedFile.size}:${validation.validRows}`
          : undefined,
      });
      if (!result) {
        setFileError(t("importFailed"));
        return;
      }
      onImported({ imported: result.imported, failed: result.failed });
      handleClose(true);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClose = (force = false) => {
    if (isProcessing && !force) return;
    setStep(1);
    setUploadedFile(null);
    setValidation(null);
    setDragActive(false);
    setFileError(null);
    onClose();
  };

  const downloadTemplate = () => {
    const blob = new Blob([buildPaymentImportTemplateCsv()], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "payment_import_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  const previewRows = validation?.preview.slice(0, 10) ?? [];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-1001 p-4">
      <div className="bg-surface rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-border-light">
          <div>
            <h2 className="text-xl font-semibold text-text-primary">
              {t("title")}
            </h2>
            <p className="text-sm text-text-secondary mt-1">{t("subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={() => handleClose()}
            disabled={isProcessing}
            className="p-2 text-text-secondary hover:text-text-primary transition-smooth disabled:opacity-50"
          >
            <Icon name="X" size={20} />
          </button>
        </div>

        <div className="px-6 py-4 bg-secondary-25 border-b border-border-light">
          <div className="flex items-center justify-between">
            {[1, 2, 3].map((n) => (
              <React.Fragment key={n}>
                {n > 1 ? (
                  <div
                    className={`w-16 h-0.5 ${step >= n ? "bg-primary" : "bg-secondary-200"}`}
                  />
                ) : null}
                <div
                  className={`flex items-center space-x-2 ${step >= n ? "text-primary" : "text-text-secondary"}`}
                >
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                      step >= n
                        ? "bg-primary text-white"
                        : "bg-secondary-200 text-text-secondary"
                    }`}
                  >
                    {n}
                  </div>
                  <span className="text-sm font-medium">
                    {n === 1
                      ? t("stepUpload")
                      : n === 2
                        ? t("stepValidate")
                        : t("stepImport")}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="p-6">
          {fileError ? (
            <p className="mb-4 text-sm text-error">{fileError}</p>
          ) : null}

          {step === 1 && (
            <div className="space-y-6">
              <div className="bg-primary-50 border border-primary-100 rounded-lg p-4">
                <div className="flex items-start space-x-3">
                  <Icon name="Info" size={20} className="text-primary mt-0.5" />
                  <div className="flex-1">
                    <h3 className="text-sm font-medium text-primary mb-1">
                      {t("csvRequiredTitle")}
                    </h3>
                    <p className="text-sm text-primary mb-3">
                      {t("csvRequiredDesc")}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      iconName="Download"
                      onClick={downloadTemplate}
                    >
                      {t("downloadTemplate")}
                    </Button>
                  </div>
                </div>
              </div>

              <div
                className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-all ${
                  dragActive
                    ? "border-primary bg-primary-50"
                    : "border-border-medium hover:border-primary hover:bg-primary-25"
                }`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileSelect}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="space-y-4">
                  <div className="w-16 h-16 mx-auto bg-primary-100 rounded-full flex items-center justify-center">
                    <Icon name="Upload" size={32} className="text-primary" />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium text-text-primary mb-2">
                      {t("dropTitle")}
                    </h3>
                    <p className="text-text-secondary mb-4">
                      {t("dropSubtitle")}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {t("selectFile")}
                    </Button>
                  </div>
                  <div className="text-xs text-text-secondary">
                    {t("fileHint")}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="text-center space-y-4 py-8">
              <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary mx-auto" />
              <h3 className="text-lg font-medium text-text-primary">
                {t("validatingTitle")}
              </h3>
              <p className="text-text-secondary">{t("validatingDesc")}</p>
            </div>
          )}

          {step === 3 && validation && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-surface border border-border-light rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-text-primary">
                    {validation.totalRows}
                  </div>
                  <div className="text-sm text-text-secondary">
                    {t("totalRows")}
                  </div>
                </div>
                <div className="bg-success-50 border border-success-200 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-success">
                    {validation.validRows}
                  </div>
                  <div className="text-sm text-success-700">{t("validRows")}</div>
                </div>
                <div className="bg-error-50 border border-error-200 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-error">
                    {validation.invalidRows}
                  </div>
                  <div className="text-sm text-error-700">{t("invalidRows")}</div>
                </div>
              </div>

              {validation.errors.length > 0 ? (
                <div className="bg-error-50 border border-error-200 rounded-lg p-4">
                  <h4 className="font-medium text-error mb-3 flex items-center">
                    <Icon name="AlertTriangle" size={16} className="mr-2" />
                    {t("validationErrors")}
                  </h4>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {validation.errors.map((error, index) => (
                      <div key={index} className="text-sm text-error-700">
                        {t("errorRow", {
                          row: error.row,
                          message: errorMessage(error.code),
                          field: error.field,
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="bg-surface border border-border-light rounded-lg overflow-hidden">
                <div className="px-4 py-3 bg-secondary-50 border-b border-border-light">
                  <h4 className="font-medium text-text-primary">
                    {t("previewTitle")}
                  </h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead className="bg-secondary-25">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-text-secondary">
                          {t("previewOwner")}
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-text-secondary">
                          {t("previewProperty")}
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-text-secondary">
                          {t("previewUnit")}
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-text-secondary">
                          {t("previewAmount")}
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-text-secondary">
                          {t("previewDate")}
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-text-secondary">
                          {t("previewMethod")}
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-text-secondary">
                          {t("previewAllocations")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-light">
                      {previewRows.map((row) => (
                        <tr key={row.row}>
                          <td className="px-4 py-2 text-sm text-text-primary">
                            {row.ownerName}
                          </td>
                          <td className="px-4 py-2 text-sm text-text-primary">
                            {row.property}
                          </td>
                          <td className="px-4 py-2 text-sm text-text-primary">
                            {row.unit}
                          </td>
                          <td className="px-4 py-2 text-sm text-text-primary">
                            {formatCurrency(row.amount)}
                          </td>
                          <td className="px-4 py-2 text-sm text-text-primary">
                            {row.date}
                          </td>
                          <td className="px-4 py-2 text-sm text-text-primary">
                            {translateMethod(row.method)}
                          </td>
                          <td className="px-4 py-2 text-sm text-text-secondary font-mono">
                            {row.allocationSummary}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {validation.preview.length > previewRows.length ? (
                  <p className="px-4 py-2 text-xs text-text-secondary">
                    {t("previewMore", {
                      count: validation.preview.length - previewRows.length,
                    })}
                  </p>
                ) : null}
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row justify-end space-y-2 space-y-reverse sm:space-y-0 sm:space-x-3 mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose()}
              disabled={isProcessing}
              className="w-full sm:w-auto"
            >
              {t("cancel")}
            </Button>
            {step === 3 && validation ? (
              <Button
                type="button"
                onClick={handleSubmit}
                loading={isProcessing}
                iconName="Upload"
                className="w-full sm:w-auto"
                disabled={validation.validRows === 0}
              >
                {isProcessing
                  ? t("importing")
                  : t("importPayments", { count: validation.validRows })}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export default BulkImportModal;
