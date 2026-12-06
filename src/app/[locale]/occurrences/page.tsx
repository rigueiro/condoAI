"use client";

import React, { Suspense, useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import Header from "@/components/ui/header";
import BreadcrumbNavigation from "@/components/ui/breadcrumb";
import Icon from "@/components/icon";
import { downloadCsv } from "@/lib/export-csv";
import { useRouter } from "@/i18n/navigation";
import { usePortfolio } from "@/lib/portfolio";
import {
  buildOccurrenceAttentionItems,
  isOpenOccurrenceStatus,
  useOccurrences,
} from "@/lib/occurrences";
import { useResolveVendorLabel } from "@/lib/operations";

import AttentionPanel from "./components/attention-panel";
import NewOccurrenceModal from "./components/new-occurrence-modal";
import OccurrenceStatistics from "./components/occurrence-statistics";
import OccurrenceFilters, {
  type OccurrenceFiltersState,
} from "./components/occurrence-filters";
import OccurrenceTable from "./components/occurrence-table";
import BulkOperations from "./components/bulk-operations";
import {
  formatOccurrenceDate,
  occurrenceMatchesSearch,
  toOccurrenceRows,
  type Occurrence,
  type OccurrenceRow,
} from "./types";

type OccurrencesTab = "attention" | "all";

function tabFromParam(value: string | null, openOnly: boolean): OccurrencesTab {
  if (value === "attention" || value === "all") return value;
  if (openOnly) return "attention";
  return "attention";
}

function OccurrencesPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-6 py-8">
            <div className="h-40 rounded-lg border border-border-light bg-surface" />
          </div>
        }
      >
        <OccurrencesContent />
      </Suspense>
    </div>
  );
}

function OccurrencesContent() {
  const t = useTranslations("occurrences");
  const tState = useTranslations("occurrences.states");
  const tCategory = useTranslations("occurrences.categories");
  const tPriority = useTranslations("occurrences.priorities");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { portfolio } = usePortfolio();
  const { condominiums, owners, units } = portfolio;
  const condoFromQuery = searchParams.get("condo");
  const preferredId =
    condoFromQuery && condominiums.some((condo) => condo.id === condoFromQuery)
      ? condoFromQuery
      : (condominiums[0]?.id ?? "");
  const openNew = searchParams.get("new") === "1";
  const openOnly = searchParams.get("open") === "1";
  const {
    occurrences,
    upsertOccurrence,
    removeOccurrences,
    markOccurrencesResolved,
  } = useOccurrences();
  const resolveVendorLabel = useResolveVendorLabel();

  const [tab, setTab] = useState<OccurrencesTab>(() =>
    tabFromParam(searchParams.get("tab"), openOnly),
  );
  const [selectedOccurrences, setSelectedOccurrences] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOccurrence, setEditingOccurrence] = useState<Occurrence | null>(
    null,
  );
  const [filters, setFilters] = useState<OccurrenceFiltersState>({
    search: "",
    condominiumId: "",
    category: "",
    state: "",
    priority: "",
  });

  // Open the form whenever `?new=1` appears (adjusting state during render
  // instead of in an effect avoids a cascading re-render).
  const [seenOpenNew, setSeenOpenNew] = useState(false);
  if (openNew !== seenOpenNew) {
    setSeenOpenNew(openNew);
    if (openNew) {
      setEditingOccurrence(null);
      setIsModalOpen(true);
    }
  }

  const occurrenceRows = useMemo(
    () => toOccurrenceRows(occurrences, condominiums, owners),
    [occurrences, condominiums, owners],
  );

  const attentionItems = useMemo(
    () => buildOccurrenceAttentionItems(occurrences, condominiums),
    [occurrences, condominiums],
  );

  const tabs: { key: OccurrencesTab; count: number }[] = [
    { key: "attention", count: attentionItems.length },
    { key: "all", count: occurrenceRows.length },
  ];

  const filteredRows = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return occurrenceRows.filter((row) => {
      const { occurrence } = row;
      if (openOnly && !isOpenOccurrenceStatus(occurrence.status)) return false;
      return (
        occurrenceMatchesSearch(row, q) &&
        (!filters.category || occurrence.category === filters.category) &&
        (!filters.state || occurrence.status === filters.state) &&
        (!filters.priority || occurrence.priority === filters.priority)
      );
    });
  }, [occurrenceRows, filters, openOnly]);

  const handleAddOccurrence = useCallback(() => {
    setEditingOccurrence(null);
    setIsModalOpen(true);
  }, []);

  const handleEditOccurrence = useCallback((row: OccurrenceRow) => {
    setEditingOccurrence(row.occurrence);
    setIsModalOpen(true);
  }, []);

  const handleDeleteOccurrence = useCallback(
    (id: string) => {
      if (!window.confirm(t("confirmDelete"))) return;
      removeOccurrences([id]);
      setSelectedOccurrences((prev) => prev.filter((sid) => sid !== id));
    },
    [t, removeOccurrences],
  );

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    setEditingOccurrence(null);
    if (openNew || condoFromQuery) {
      router.replace("/occurrences");
    }
  }, [openNew, condoFromQuery, router]);

  const handleSaveOccurrence = useCallback(
    (occurrence: Occurrence) => {
      upsertOccurrence(occurrence);
      closeModal();
    },
    [upsertOccurrence, closeModal],
  );

  const handleOccurrenceSelect = useCallback(
    (id: string, isSelected: boolean) => {
      setSelectedOccurrences((prev) =>
        isSelected ? [...prev, id] : prev.filter((sid) => sid !== id),
      );
    },
    [],
  );

  const handleSelectAll = useCallback(
    (isSelected: boolean) => {
      setSelectedOccurrences(
        isSelected ? filteredRows.map((r) => r.occurrence.id) : [],
      );
    },
    [filteredRows],
  );

  const handleBulkMarkResolved = useCallback(() => {
    markOccurrencesResolved(selectedOccurrences);
    setSelectedOccurrences([]);
  }, [selectedOccurrences, markOccurrencesResolved]);

  const handleBulkExport = useCallback(() => {
    const selected = occurrenceRows.filter((r) =>
      selectedOccurrences.includes(r.occurrence.id),
    );
    const headers = [
      t("stats.csvHeaders.title"),
      t("stats.csvHeaders.category"),
      t("stats.csvHeaders.property"),
      t("stats.csvHeaders.unit"),
      t("stats.csvHeaders.priority"),
      t("stats.csvHeaders.state"),
      t("stats.csvHeaders.reportedBy"),
      t("stats.csvHeaders.reportedAt"),
      t("stats.csvHeaders.assignedTo"),
    ];
    const rows = selected.map(({ occurrence, condominiumName, ownerName }) => [
      occurrence.title,
      tCategory(occurrence.category),
      condominiumName,
      occurrence.unit ?? "",
      tPriority(occurrence.priority),
      tState(occurrence.status),
      ownerName ?? "",
      formatOccurrenceDate(occurrence.dateTime),
      resolveVendorLabel(occurrence.vendorId, occurrence.assignedTo),
    ]);
    downloadCsv(headers, rows, "occurrences-selected.csv");
  }, [occurrenceRows, selectedOccurrences, t, tCategory, tPriority, tState, resolveVendorLabel]);

  const handleBulkDelete = useCallback(() => {
    if (!window.confirm(t("confirmDeleteSelected"))) return;
    removeOccurrences(selectedOccurrences);
    setSelectedOccurrences([]);
  }, [selectedOccurrences, t, removeOccurrences]);

  return (
    <>
      <div className="max-w-7xl mx-auto px-6 py-8">
        <BreadcrumbNavigation />

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-text-primary mb-2">
              {t("title")}
            </h1>
            <p className="text-text-secondary">{t("subtitle")}</p>
          </div>
          <div className="mt-4 lg:mt-0 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleAddOccurrence}
              className="inline-flex items-center justify-center space-x-2 bg-primary text-white px-6 py-3 rounded-lg font-medium hover:bg-primary-700 transition-smooth"
            >
              <Icon name="Plus" size={20} />
              <span>{t("addOccurrence")}</span>
            </button>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap gap-1 border-b border-border-light">
          {tabs.map(({ key, count }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-smooth ${
                tab === key
                  ? "border-primary text-primary"
                  : "border-transparent text-text-secondary hover:text-text-primary"
              }`}
            >
              {t(`tabs.${key}`)}
              <span className="ml-1.5 text-xs text-text-secondary">
                ({count})
              </span>
            </button>
          ))}
        </div>

        {tab === "attention" ? (
          <AttentionPanel items={attentionItems} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            <div className="lg:col-span-1">
              <OccurrenceStatistics rows={occurrenceRows} />
            </div>

            <div className="lg:col-span-3 space-y-6">
              <OccurrenceFilters
                filters={filters}
                onFiltersChange={setFilters}
              />

              {selectedOccurrences.length > 0 && (
                <BulkOperations
                  selectedCount={selectedOccurrences.length}
                  onClearSelection={() => setSelectedOccurrences([])}
                  onMarkResolved={handleBulkMarkResolved}
                  onExportSelected={handleBulkExport}
                  onDeleteSelected={handleBulkDelete}
                />
              )}

              <OccurrenceTable
                rows={filteredRows}
                selectedOccurrences={selectedOccurrences}
                onOccurrenceSelect={handleOccurrenceSelect}
                onSelectAll={handleSelectAll}
                onEditOccurrence={handleEditOccurrence}
                onDeleteOccurrence={handleDeleteOccurrence}
              />
            </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <NewOccurrenceModal
          occurrence={editingOccurrence}
          condominiums={condominiums}
          owners={owners}
          units={units}
          defaultCondominiumId={preferredId}
          onClose={closeModal}
          onSave={handleSaveOccurrence}
        />
      )}
    </>
  );
}

export default OccurrencesPage;
