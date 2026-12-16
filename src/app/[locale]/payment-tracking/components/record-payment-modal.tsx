import React, { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import Icon from "@/components/icon";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import {
  useCollections,
  type AllocationInput,
  type RecordPaymentInput,
} from "@/lib/collections";
import { roundCurrency } from "@/lib/quota";

type ErrorsType = { [key: string]: string };

export type RecordPaymentInitialValues = {
  ownerId?: string;
  amount?: number | string;
  notes?: string;
};

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: RecordPaymentInput) => void | Promise<void>;
  initialValues?: RecordPaymentInitialValues | null;
}

type LineDraft = {
  key: string;
  target: AllocationInput["target"];
  quotaId?: string | null;
  chargeId?: string | null;
  label: string;
  openAmount: number;
  apply: string;
};

function buildAutoLines(
  openDebits: AllocationInput[],
  amount: string,
): LineDraft[] {
  const payment = parseFloat(amount);
  let remaining = Number.isFinite(payment) && payment > 0 ? payment : 0;
  return openDebits.map((debit, index) => {
    const openAmount = Number(debit.amount) || 0;
    const take =
      remaining > 0 ? roundCurrency(Math.min(remaining, openAmount)) : 0;
    remaining = roundCurrency(remaining - take);
    return {
      key: `${debit.target}-${debit.quotaId ?? debit.chargeId ?? index}`,
      target: debit.target,
      quotaId: debit.quotaId,
      chargeId: debit.chargeId,
      label: debit.label ?? "",
      openAmount,
      apply: take > 0 ? String(take) : "",
    };
  });
}

function RecordPaymentModalForm({
  onClose,
  onSubmit,
  initialValues,
}: Omit<RecordPaymentModalProps, "isOpen">) {
  const [formData, setFormData] = useState({
    ownerId: initialValues?.ownerId ?? "",
    amount:
      initialValues?.amount != null && initialValues.amount !== ""
        ? String(initialValues.amount)
        : "",
    paymentMethod: "Bank Transfer",
    notes: initialValues?.notes ?? "",
    paymentDate: new Date().toISOString().split("T")[0],
  });
  const [manualLines, setManualLines] = useState<LineDraft[]>([]);
  const [touchedAllocations, setTouchedAllocations] = useState(false);

  const t = useTranslations("paymentTracking.recordPaymentModal");
  const tVal = useTranslations("paymentTracking.recordPaymentModal.validation");
  const tMethods = useTranslations("paymentTracking.paymentMethods");
  const { formatCurrency, currencySymbol } = useFormatCurrency();
  const { ownersWithBalances, openDebitsForOwner } = useCollections();
  const [errors, setErrors] = useState<ErrorsType>({});

  const paymentMethodKeys = [
    "bankTransfer",
    "creditCard",
    "check",
    "cash",
    "onlinePayment",
  ] as const;
  const methodValues: Record<(typeof paymentMethodKeys)[number], string> = {
    bankTransfer: "Bank Transfer",
    creditCard: "Credit Card",
    check: "Check",
    cash: "Cash",
    onlinePayment: "Online Payment",
  };
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedOwner = ownersWithBalances.find(
    (o) => o.owner.id === formData.ownerId,
  );

  const openDebits = useMemo(
    () =>
      formData.ownerId ? openDebitsForOwner(formData.ownerId) : [],
    [formData.ownerId, openDebitsForOwner],
  );

  const autoLines = useMemo(
    () =>
      formData.ownerId
        ? buildAutoLines(openDebits, formData.amount)
        : [],
    [formData.ownerId, formData.amount, openDebits],
  );

  const debitsKey = openDebits
    .map(
      (debit, index) =>
        `${debit.target}-${debit.quotaId ?? debit.chargeId ?? index}-${debit.amount}`,
    )
    .join("|");
  const [prevDebitsKey, setPrevDebitsKey] = useState(debitsKey);
  if (touchedAllocations && debitsKey !== prevDebitsKey) {
    setPrevDebitsKey(debitsKey);
    const byKey = new Map(manualLines.map((line) => [line.key, line]));
    setManualLines(
      autoLines.map((line) => {
        const existing = byKey.get(line.key);
        return existing ? { ...line, apply: existing.apply } : line;
      }),
    );
  } else if (!touchedAllocations && debitsKey !== prevDebitsKey) {
    setPrevDebitsKey(debitsKey);
  }

  const lines = touchedAllocations ? manualLines : autoLines;

  const allocatedTotal = useMemo(
    () =>
      roundCurrency(
        lines.reduce((sum, line) => {
          const value = parseFloat(line.apply);
          return sum + (Number.isFinite(value) && value > 0 ? value : 0);
        }, 0),
      ),
    [lines],
  );

  const handleInputChange = (
    field: keyof typeof formData,
    value: string,
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (field === "ownerId") setTouchedAllocations(false);
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const handleApplyChange = (key: string, value: string) => {
    setManualLines((prev) => {
      const base = touchedAllocations ? prev : autoLines;
      return base.map((line) =>
        line.key === key ? { ...line, apply: value } : line,
      );
    });
    setTouchedAllocations(true);
    if (errors.allocations) {
      setErrors((prev) => ({ ...prev, allocations: "" }));
    }
  };

  const buildAllocations = (): AllocationInput[] | undefined => {
    const payment = parseFloat(formData.amount);
    if (!Number.isFinite(payment) || payment <= 0) return undefined;

    const explicit: AllocationInput[] = [];
    for (const line of lines) {
      const amount = parseFloat(line.apply);
      if (!Number.isFinite(amount) || amount <= 0) continue;
      explicit.push({
        target: line.target,
        quotaId: line.quotaId,
        chargeId: line.chargeId,
        amount: roundCurrency(amount),
        label: line.label,
      });
    }

    if (!touchedAllocations || explicit.length === 0) return undefined;

    const sum = roundCurrency(
      explicit.reduce((total, line) => total + Number(line.amount), 0),
    );
    if (sum < payment - 0.01) {
      explicit.push({
        target: "unapplied",
        amount: roundCurrency(payment - sum),
      });
    }
    return explicit;
  };

  const validateForm = () => {
    const newErrors: ErrorsType = {};

    if (!formData.ownerId) {
      newErrors.ownerId = tVal("ownerRequired");
    }

    const payment = parseFloat(formData.amount);
    if (!formData.amount || !(payment > 0)) {
      newErrors.amount = tVal("amountRequired");
    }

    if (!formData.paymentDate) {
      newErrors.paymentDate = tVal("dateRequired");
    }

    if (touchedAllocations && Number.isFinite(payment) && payment > 0) {
      if (Math.abs(allocatedTotal - payment) > 0.01 && allocatedTotal > payment + 0.01) {
        newErrors.allocations = tVal("allocationMismatch");
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const allocations = buildAllocations();
      await onSubmit({
        ownerId: formData.ownerId,
        amount: formData.amount,
        paymentMethod: formData.paymentMethod,
        notes: formData.notes,
        paymentDate: formData.paymentDate,
        ...(allocations ? { allocations } : {}),
      });
    } catch (error) {
      console.error("Error recording payment:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-1001 p-4">
      <div className="bg-surface rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-border-light">
          <div>
            <h2 className="text-xl font-semibold text-text-primary">
              {t("title")}
            </h2>
            <p className="text-sm text-text-secondary mt-1">
              {t("subtitle")}
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={isSubmitting}
            className="p-2 text-text-secondary hover:text-text-primary transition-smooth disabled:opacity-50"
          >
            <Icon name="X" size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t("owner")} <span className="text-error">*</span>
              </label>
              <Select
                value={formData.ownerId}
                onChange={(e) => handleInputChange("ownerId", e.target.value)}
                invalid={Boolean(errors.ownerId)}
              >
                <option value="">{t("selectOwner")}</option>
                {ownersWithBalances.map((row) => (
                  <option key={row.owner.id} value={row.owner.id}>
                    {row.owner.fullName} - {row.condominiumName} {t("unit")}{" "}
                    {row.unitLabel}
                  </option>
                ))}
              </Select>
              {errors.ownerId && (
                <p className="text-error text-xs mt-1">{errors.ownerId}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t("property")}
              </label>
              <Input
                type="text"
                value={selectedOwner?.condominiumName ?? ""}
                disabled
                placeholder={t("selectProperty")}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t("unit")}
              </label>
              <Input
                type="text"
                value={selectedOwner?.unitLabel ?? ""}
                disabled
                placeholder={t("unitPlaceholder")}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t("amount")} <span className="text-error">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-text-secondary">
                  {currencySymbol}
                </span>
                <Input
                  type="number"
                  value={formData.amount}
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleInputChange("amount", e.target.value)}
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                  error={errors.amount}
                  className="pl-8"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t("paymentMethod")}
              </label>
              <Select
                value={formData.paymentMethod}
                onChange={(e) =>
                  handleInputChange("paymentMethod", e.target.value)
                }
              >
                {paymentMethodKeys.map((key) => (
                  <option key={key} value={methodValues[key]}>
                    {tMethods(key)}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t("paymentDate")} <span className="text-error">*</span>
              </label>
              <Input
                type="date"
                value={formData.paymentDate}
                onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
                  handleInputChange("paymentDate", e.target.value)
                }
                error={errors.paymentDate}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t("notes")}
              </label>
              <textarea
                value={formData.notes}
                onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => handleInputChange("notes", e.target.value)}
                placeholder={t("notesPlaceholder")}
                rows={3}
                className="w-full rounded-lg border border-border-medium bg-surface px-3 py-2 text-sm text-text-primary focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
              />
            </div>
          </div>

          {lines.length > 0 ? (
            <div className="mt-6 space-y-3">
              <div>
                <h3 className="text-sm font-medium text-text-primary">
                  {t("allocationsTitle")}
                </h3>
                <p className="text-xs text-text-secondary mt-1">
                  {t("allocationsHint")}
                </p>
              </div>
              <ul className="divide-y divide-border-light border border-border-light rounded-lg">
                {lines.map((line) => (
                  <li
                    key={line.key}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 p-3"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text-primary truncate">
                        {line.target === "charge"
                          ? t("allocationCharge", { label: line.label })
                          : t("allocationQuota", { label: line.label })}
                      </p>
                      <p className="text-xs text-text-secondary">
                        {t("allocationOpen", {
                          amount: formatCurrency(line.openAmount),
                        })}
                      </p>
                    </div>
                    <div className="w-full sm:w-36">
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        max={line.openAmount}
                        value={line.apply}
                        onChange={(
                          e: React.ChangeEvent<
                            HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
                          >,
                        ) => handleApplyChange(line.key, e.target.value)}
                        placeholder="0.00"
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-text-secondary">
                {t("allocationSum", {
                  amount: formatCurrency(allocatedTotal),
                })}
              </p>
              {errors.allocations ? (
                <p className="text-error text-xs">{errors.allocations}</p>
              ) : null}
            </div>
          ) : null}

          {formData.amount && (
            <div className="mt-4 p-3 bg-primary-50 border border-primary-100 rounded-lg">
              <div className="flex items-center space-x-2">
                <Icon name="Info" size={16} className="text-primary" />
                <span className="text-sm text-primary font-medium">
                  {t("paymentAmountPreview", {
                    amount: formatCurrency(parseFloat(formData.amount) || 0, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  })}
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row justify-end space-y-2 space-y-reverse sm:space-y-0 sm:space-x-3 mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto"
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              loading={isSubmitting}
              iconName="Plus"
              className="w-full sm:w-auto text-white"
            >
              {isSubmitting ? t("recording") : t("save")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Renders nothing while closed, so the form state resets each time it opens. */
function RecordPaymentModal(props: RecordPaymentModalProps) {
  if (!props.isOpen) return null;
  return <RecordPaymentModalForm {...props} />;
}

export default RecordPaymentModal;
