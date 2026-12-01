"use client";

import React, {
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import Icon from "@/components/icon";
import Select from "@/components/ui/select";
import type { Unit } from "@/types";
import {
  BULK_UNIT_ROW_MAX,
  BULK_UNIT_ROW_MIN,
  UNIT_TYPES,
  createUnitDraft,
  createUnitDrafts,
  defaultBulkRowCount,
  formatPermillage,
  isUnitDraftDirty,
  parseDecimal,
  permillageSummary,
  roundPermillage,
  splitRemainingPermillage,
  unitFromDraft,
  validateUnitDrafts,
  type UnitDraft,
  type UnitDraftField,
  type UnitDraftFieldErrorCode,
} from "@/lib/portfolio";

const SAVE_ERROR_CODES = [
  "duplicateLabel",
  "permillageExceedsTotal",
  "invalidPermillage",
  "labelRequired",
  "invalidType",
  "condominiumNotFound",
  "unitHasOwners",
  "unitNotFound",
] as const;

type SaveErrorCode = (typeof SAVE_ERROR_CODES)[number];

function isSaveErrorCode(code: string): code is SaveErrorCode {
  return (SAVE_ERROR_CODES as readonly string[]).includes(code);
}

interface BulkUnitEditorProps {
  condominiumId: string;
  numberOfUnits: number;
  existingUnits: Unit[];
  totalPermillage: number;
  remainingPermillage: number;
  onCancel: () => void;
  onUpsert: (unit: Unit) => Promise<void>;
  onComplete: (savedCount: number) => void;
}

function BulkUnitEditor({
  condominiumId,
  numberOfUnits,
  existingUnits,
  totalPermillage,
  remainingPermillage,
  onCancel,
  onUpsert,
  onComplete,
}: BulkUnitEditorProps) {
  const t = useTranslations("propertiesManagement.bulkUnitEditor");
  const tTypes = useTranslations("propertiesManagement.units.types");
  const tModal = useTranslations("propertiesManagement.unitModal");
  const locale = useLocale();

  const initialCount = defaultBulkRowCount(
    existingUnits.length,
    numberOfUnits,
  );
  const [rowCountInput, setRowCountInput] = useState(String(initialCount));
  const [drafts, setDrafts] = useState<UnitDraft[]>(() =>
    createUnitDrafts(initialCount),
  );
  const [rowErrors, setRowErrors] = useState<
    Record<string, Partial<Record<UnitDraftField, UnitDraftFieldErrorCode>>>
  >({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const draftPermillage = useMemo(() => {
    return roundPermillage(
      drafts.reduce((sum, draft) => {
        const value = parseDecimal(draft.permillage);
        return sum + (Number.isFinite(value) && value > 0 ? value : 0);
      }, 0),
    );
  }, [drafts]);

  const combinedSummary = useMemo(() => {
    const allocated = roundPermillage(
      totalPermillage - remainingPermillage + draftPermillage,
    );
    return permillageSummary(
      [{ permillage: allocated } as Unit],
      totalPermillage,
    );
  }, [draftPermillage, remainingPermillage, totalPermillage]);

  const allocatedPercent = Math.min(
    100,
    combinedSummary.total > 0
      ? (combinedSummary.allocated / combinedSummary.total) * 100
      : 0,
  );
  const barClass = combinedSummary.isComplete
    ? "bg-success"
    : combinedSummary.isOver
      ? "bg-error"
      : "bg-warning";
  const statusClass = combinedSummary.isComplete
    ? "text-success"
    : combinedSummary.isOver
      ? "text-error"
      : "text-warning";
  const totalLabel = formatPermillage(combinedSummary.total, locale);
  const statusLabel = combinedSummary.isComplete
    ? t("permillageComplete", { total: totalLabel })
    : combinedSummary.isOver
      ? t("permillageOver", { total: totalLabel })
      : t("permillageUnder");

  const fieldErrorMessage = (
    code: UnitDraftFieldErrorCode | undefined,
  ): string | null => {
    if (!code) return null;
    if (code === "permillageExceeds") {
      return t("validation.permillageExceeds", {
        remaining: formatPermillage(remainingPermillage, locale),
      });
    }
    return t(`validation.${code}`);
  };

  const updateDraft = (
    key: string,
    field: keyof UnitDraft,
    value: string,
  ) => {
    setDrafts((prev) =>
      prev.map((draft) =>
        draft.key === key ? { ...draft, [field]: value } : draft,
      ),
    );
    if (field === "label" || field === "permillage" || field === "areaSqm") {
      setRowErrors((prev) => {
        if (!prev[key]?.[field]) return prev;
        const nextRow = { ...prev[key] };
        delete nextRow[field];
        const next = { ...prev };
        if (Object.keys(nextRow).length === 0) delete next[key];
        else next[key] = nextRow;
        return next;
      });
    }
    if (globalError) setGlobalError(null);
  };

  const handleGenerate = () => {
    const parsed = Number(rowCountInput);
    const hasDirty = drafts.some(isUnitDraftDirty);
    if (hasDirty && !window.confirm(t("confirmRegenerate"))) {
      return;
    }
    const next = createUnitDrafts(parsed);
    setDrafts(next);
    setRowCountInput(String(next.length));
    setRowErrors({});
    setGlobalError(null);
  };

  const handleAddRow = () => {
    if (drafts.length >= BULK_UNIT_ROW_MAX) return;
    setDrafts((prev) => [...prev, createUnitDraft()]);
  };

  const handleRemoveRow = (key: string) => {
    setDrafts((prev) =>
      prev.length <= 1 ? prev : prev.filter((draft) => draft.key !== key),
    );
    setRowErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSplitPermillage = () => {
    setDrafts((prev) =>
      splitRemainingPermillage(prev, remainingPermillage),
    );
    setRowErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        if (next[key]?.permillage) {
          const row = { ...next[key] };
          delete row.permillage;
          if (Object.keys(row).length === 0) delete next[key];
          else next[key] = row;
        }
      }
      return next;
    });
    if (globalError) setGlobalError(null);
  };

  const handleCellKeyDown = (
    e: KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
    rowIndex: number,
    colIndex: number,
  ) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const nextRow = rowIndex + 1;
    if (nextRow >= drafts.length) return;
    const selector = `[data-bulk-cell="${nextRow}-${colIndex}"]`;
    const el = document.querySelector<HTMLElement>(selector);
    el?.focus();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateUnitDrafts(
      drafts,
      existingUnits,
      remainingPermillage,
    );
    setRowErrors(validation.rowErrors);
    if (!validation.ok) {
      setGlobalError(
        validation.globalError
          ? t("validation.permillageExceedsTotal", {
              remaining: formatPermillage(remainingPermillage, locale),
            })
          : t("validation.fixIncomplete"),
      );
      return;
    }

    setSaving(true);
    setGlobalError(null);

    let savedCount = 0;
    let remainingDrafts = [...drafts];

    try {
      for (const draft of drafts) {
        await onUpsert(unitFromDraft(draft, condominiumId));
        savedCount += 1;
        remainingDrafts = remainingDrafts.filter((row) => row.key !== draft.key);
        setDrafts(remainingDrafts);
      }
      onComplete(savedCount);
    } catch (err) {
      const code = err instanceof Error ? err.message : "requestFailed";
      setGlobalError(
        isSaveErrorCode(code)
          ? tModal(`errors.${code}`)
          : tModal("errors.requestFailed"),
      );
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (saving) return;
    const hasDirty = drafts.some(isUnitDraftDirty);
    if (hasDirty && !window.confirm(t("confirmCancel"))) return;
    onCancel();
  };

  return (
    <section
      className="bg-surface rounded-lg border border-border-light overflow-hidden"
      aria-labelledby="bulk-unit-editor-title"
    >
      <div className="px-6 py-4 border-b border-border-light flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h2
            id="bulk-unit-editor-title"
            className="text-lg font-semibold text-text-primary"
          >
            {t("title")}
          </h2>
          <p className="text-sm text-text-secondary mt-0.5">{t("subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={handleCancel}
          disabled={saving}
          className="self-end sm:self-start p-2 text-text-secondary hover:text-text-primary hover:bg-secondary-50 rounded-lg transition-smooth disabled:opacity-60"
          aria-label={t("cancel")}
        >
          <Icon name="X" size={20} />
        </button>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)}>
        <div className="px-6 py-4 border-b border-border-light bg-secondary-50/60 flex flex-col lg:flex-row lg:items-end gap-3">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="bulk-row-count"
              className="block text-sm font-medium text-text-primary mb-1.5"
            >
              {t("rowCountLabel")}
            </label>
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
              <input
                id="bulk-row-count"
                type="number"
                inputMode="numeric"
                min={BULK_UNIT_ROW_MIN}
                max={BULK_UNIT_ROW_MAX}
                value={rowCountInput}
                onChange={(e) => setRowCountInput(e.target.value)}
                className="w-full sm:w-28 px-3 py-2 border border-border-light rounded-lg text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary transition-smooth"
              />
              <button
                type="button"
                onClick={handleGenerate}
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-border-light text-text-primary hover:bg-secondary-100 transition-smooth disabled:opacity-60"
              >
                <Icon name="RefreshCw" size={14} />
                <span>{t("generate")}</span>
              </button>
              <button
                type="button"
                onClick={handleSplitPermillage}
                disabled={saving || remainingPermillage <= 0}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-border-light text-text-primary hover:bg-secondary-100 transition-smooth disabled:opacity-60"
              >
                <Icon name="Scale" size={14} />
                <span>{t("splitPermillage")}</span>
              </button>
            </div>
            <p className="text-xs text-text-secondary mt-1.5">
              {t("rowCountHint", {
                min: BULK_UNIT_ROW_MIN,
                max: BULK_UNIT_ROW_MAX,
              })}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-[720px] w-full text-left text-sm">
            <thead className="border-b border-border-light bg-secondary-50 text-xs uppercase text-text-secondary">
              <tr>
                <th className="px-3 py-3 font-medium w-10">#</th>
                <th className="px-3 py-3 font-medium min-w-[8rem]">
                  {t("columns.label")}
                </th>
                <th className="px-3 py-3 font-medium min-w-[5rem]">
                  {t("columns.floor")}
                </th>
                <th className="px-3 py-3 font-medium min-w-[8rem]">
                  {t("columns.type")}
                </th>
                <th className="px-3 py-3 font-medium min-w-[6rem]">
                  {t("columns.area")}
                </th>
                <th className="px-3 py-3 font-medium min-w-[7rem]">
                  {t("columns.permillage")}
                </th>
                <th className="px-3 py-3 font-medium w-12">
                  <span className="sr-only">{t("columns.remove")}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light">
              {drafts.map((draft, rowIndex) => {
                const errors = rowErrors[draft.key] ?? {};
                return (
                  <tr key={draft.key} className="align-top">
                    <td className="px-3 py-2 text-text-secondary tabular-nums">
                      {rowIndex + 1}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        data-bulk-cell={`${rowIndex}-0`}
                        type="text"
                        value={draft.label}
                        onChange={(e) =>
                          updateDraft(draft.key, "label", e.target.value)
                        }
                        onKeyDown={(e) =>
                          handleCellKeyDown(e, rowIndex, 0)
                        }
                        disabled={saving}
                        placeholder={t("labelPlaceholder")}
                        aria-label={t("columns.label")}
                        aria-invalid={Boolean(errors.label)}
                        className={`w-full px-2.5 py-1.5 border rounded-md text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary transition-smooth ${
                          errors.label
                            ? "border-error"
                            : "border-border-light"
                        }`}
                      />
                      {errors.label && (
                        <p className="mt-1 text-xs text-error">
                          {fieldErrorMessage(errors.label)}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        data-bulk-cell={`${rowIndex}-1`}
                        type="text"
                        value={draft.floor}
                        onChange={(e) =>
                          updateDraft(draft.key, "floor", e.target.value)
                        }
                        onKeyDown={(e) =>
                          handleCellKeyDown(e, rowIndex, 1)
                        }
                        disabled={saving}
                        placeholder={t("floorPlaceholder")}
                        aria-label={t("columns.floor")}
                        className="w-full px-2.5 py-1.5 border border-border-light rounded-md text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary transition-smooth"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Select
                        data-bulk-cell={`${rowIndex}-2`}
                        value={draft.type}
                        selectSize="sm"
                        disabled={saving}
                        aria-label={t("columns.type")}
                        onChange={(e) =>
                          updateDraft(
                            draft.key,
                            "type",
                            e.target.value as Unit["type"],
                          )
                        }
                        onKeyDown={(e) =>
                          handleCellKeyDown(e, rowIndex, 2)
                        }
                      >
                        {UNIT_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {tTypes(type)}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        data-bulk-cell={`${rowIndex}-3`}
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        value={draft.areaSqm}
                        onChange={(e) =>
                          updateDraft(draft.key, "areaSqm", e.target.value)
                        }
                        onKeyDown={(e) =>
                          handleCellKeyDown(e, rowIndex, 3)
                        }
                        disabled={saving}
                        placeholder={t("areaPlaceholder")}
                        aria-label={t("columns.area")}
                        aria-invalid={Boolean(errors.areaSqm)}
                        className={`w-full px-2.5 py-1.5 border rounded-md text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary transition-smooth ${
                          errors.areaSqm
                            ? "border-error"
                            : "border-border-light"
                        }`}
                      />
                      {errors.areaSqm && (
                        <p className="mt-1 text-xs text-error">
                          {fieldErrorMessage(errors.areaSqm)}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        data-bulk-cell={`${rowIndex}-4`}
                        type="number"
                        inputMode="decimal"
                        min="0.001"
                        step="0.001"
                        value={draft.permillage}
                        onChange={(e) =>
                          updateDraft(
                            draft.key,
                            "permillage",
                            e.target.value,
                          )
                        }
                        onKeyDown={(e) =>
                          handleCellKeyDown(e, rowIndex, 4)
                        }
                        disabled={saving}
                        placeholder={t("permillagePlaceholder")}
                        aria-label={t("columns.permillage")}
                        aria-invalid={Boolean(errors.permillage)}
                        className={`w-full px-2.5 py-1.5 border rounded-md text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary transition-smooth ${
                          errors.permillage
                            ? "border-error"
                            : "border-border-light"
                        }`}
                      />
                      {errors.permillage && (
                        <p className="mt-1 text-xs text-error">
                          {fieldErrorMessage(errors.permillage)}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(draft.key)}
                        disabled={saving || drafts.length <= 1}
                        className="p-2 text-text-secondary hover:text-error hover:bg-error-50 rounded-lg transition-smooth disabled:opacity-40"
                        aria-label={t("removeRow")}
                        title={t("removeRow")}
                      >
                        <Icon name="Trash2" size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3 border-t border-border-light">
          <button
            type="button"
            onClick={handleAddRow}
            disabled={saving || drafts.length >= BULK_UNIT_ROW_MAX}
            className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-primary-700 transition-smooth disabled:opacity-50"
          >
            <Icon name="Plus" size={16} />
            <span>{t("addRow")}</span>
          </button>
        </div>

        <div className="sticky bottom-0 px-6 py-4 border-t border-border-light bg-surface space-y-3">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <p className="text-sm text-text-primary">
                {t("permillageAllocated", {
                  allocated: formatPermillage(
                    combinedSummary.allocated,
                    locale,
                  ),
                  total: formatPermillage(combinedSummary.total, locale),
                  drafts: formatPermillage(draftPermillage, locale),
                })}
              </p>
              <p className={`text-sm font-medium ${statusClass}`}>
                {statusLabel}
              </p>
            </div>
            <div
              className="h-2 rounded-full bg-secondary-200 overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={combinedSummary.total}
              aria-valuenow={combinedSummary.allocated}
              aria-label={t("title")}
            >
              <div
                className={`h-full rounded-full transition-smooth ${barClass}`}
                style={{ width: `${allocatedPercent}%` }}
              />
            </div>
            <p className="text-xs text-text-secondary mt-2">
              {combinedSummary.isOver
                ? t("permillageOverHint", {
                    amount: formatPermillage(
                      Math.abs(combinedSummary.remaining),
                      locale,
                    ),
                    total: totalLabel,
                  })
                : t("permillageRemaining", {
                    remaining: formatPermillage(
                      combinedSummary.remaining,
                      locale,
                    ),
                  })}
            </p>
          </div>

          {globalError && (
            <p className="text-sm text-error" role="alert">
              {globalError}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleCancel}
              disabled={saving}
              className="w-full sm:w-auto px-6 py-2 text-text-secondary hover:text-text-primary hover:bg-secondary-50 rounded-lg transition-smooth disabled:opacity-60"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={saving || drafts.length === 0}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-primary text-white px-6 py-2 rounded-lg font-medium hover:bg-primary-700 transition-smooth disabled:opacity-60"
            >
              <Icon name="Save" size={16} />
              <span>
                {saving
                  ? t("saving")
                  : t("saveAll", { count: drafts.length })}
              </span>
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

export default BulkUnitEditor;
