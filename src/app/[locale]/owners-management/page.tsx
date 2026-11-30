"use client";

import React, { useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import Header from "@/components/ui/header";
import BreadcrumbNavigation from "@/components/ui/breadcrumb";
import Button from "@/components/ui/button";

import OwnerModal, { type OwnerFormSave } from "./components/owner-modal";
import OwnerStatistics from "./components/owner-statistics";
import OwnerFilters, {
  EMPTY_OWNER_FILTERS,
  type OwnerFilterState,
} from "./components/owner-filters";
import OwnerTable from "./components/owner-table";
import BulkOperations from "./components/bulk-operations";
import { type OwnerRow } from "./components/types";
import { useExportOwners } from "./components/use-export-owners";
import { ownerFromFormSave, usePortfolio } from "@/lib/portfolio";
import { useCollections } from "@/lib/collections";

function OwnersManagement() {
  const t = useTranslations("ownersManagement");
  const { portfolio, upsertOwner, removeOwner } = usePortfolio();
  const preferredId = portfolio.condominiums[0]?.id ?? "";
  const { ownersWithBalances, isReady } = useCollections();
  const portfolioProperties = portfolio.condominiums.map((c) => ({
    id: c.id,
    name: c.name,
  }));
  const [selectedOwners, setSelectedOwners] = useState<string[]>([]);
  const [isOwnerModalOpen, setIsOwnerModalOpen] = useState(false);
  const [editingOwner, setEditingOwner] = useState<OwnerRow | null>(null);
  const [filters, setFilters] = useState<OwnerFilterState>(EMPTY_OWNER_FILTERS);
  const exportOwners = useExportOwners();

  const matchesFilters = (
    row: OwnerRow,
    active: OwnerFilterState,
    ignoreStatus = false,
  ) => {
    const { owner } = row;
    const query = active.search.toLowerCase();
    const matchesSearch =
      !query ||
      owner.fullName.toLowerCase().includes(query) ||
      row.unitLabel.toLowerCase().includes(query) ||
      owner.contacts.email.toLowerCase().includes(query);
    const matchesProperty =
      !active.property ||
      row.occupancies.some((item) => item.condominiumName === active.property);
    const matchesStatus =
      ignoreStatus ||
      !active.paymentStatus ||
      row.paymentStatus === active.paymentStatus;
    const matchesBalance = (() => {
      switch (active.balanceRange) {
        case "zero":
          return row.currentBalance === 0;
        case "low":
          return row.currentBalance > 0 && row.currentBalance <= 1000;
        case "medium":
          return row.currentBalance > 1000 && row.currentBalance <= 3000;
        case "high":
          return row.currentBalance > 3000;
        default:
          return true;
      }
    })();
    return matchesSearch && matchesProperty && matchesStatus && matchesBalance;
  };

  const filteredOwners = useMemo(
    () => ownersWithBalances.filter((row) => matchesFilters(row, filters)),
    [filters, ownersWithBalances],
  );

  // Status chip counts respect every filter except the status chip itself.
  const statusCounts = useMemo(() => {
    const counts = { current: 0, pending: 0, overdue: 0, agreement: 0 };
    let total = 0;
    for (const row of ownersWithBalances) {
      if (!matchesFilters(row, filters, true)) continue;
      total += 1;
      if (row.paymentStatus) counts[row.paymentStatus] += 1;
    }
    return { counts, total };
  }, [filters, ownersWithBalances]);

  // Owners hidden by a filter no longer count as selected.
  const visibleSelected = useMemo(() => {
    const visible = new Set(filteredOwners.map((row) => row.owner.id));
    return selectedOwners.filter((id) => visible.has(id));
  }, [filteredOwners, selectedOwners]);

  const handleAddOwner = () => {
    setEditingOwner(null);
    setIsOwnerModalOpen(true);
  };

  const handleEditOwner = (row: OwnerRow) => {
    setEditingOwner(row);
    setIsOwnerModalOpen(true);
  };

  const handleDeleteOwner = (ownerId: string) => {
    if (window.confirm(t("confirmDeleteUndone"))) {
      removeOwner(ownerId);
      setSelectedOwners((prev) => prev.filter((id) => id !== ownerId));
    }
  };

  const handleSaveOwner = (data: OwnerFormSave) => {
    const { owner, occupancies } = ownerFromFormSave(data, editingOwner?.owner);
    upsertOwner(owner, occupancies);
    setIsOwnerModalOpen(false);
    setEditingOwner(null);
  };

  const handleOwnerSelect = (ownerId: string, isSelected: boolean) => {
    if (isSelected) {
      setSelectedOwners((prev) => [...prev, ownerId]);
    } else {
      setSelectedOwners((prev) => prev.filter((id) => id !== ownerId));
    }
  };

  const handleSelectAll = (isSelected: boolean) => {
    if (isSelected) {
      setSelectedOwners(filteredOwners.map((row) => row.owner.id));
    } else {
      setSelectedOwners([]);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <BreadcrumbNavigation />

        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
              {t("title")}
            </h1>
            <p className="mt-1 text-text-secondary">{t("subtitle")}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              iconName="Download"
              disabled={filteredOwners.length === 0}
              onClick={() => exportOwners(filteredOwners)}
            >
              {t("export")}
            </Button>
            <Button iconName="Plus" onClick={handleAddOwner}>
              {t("addOwner")}
            </Button>
          </div>
        </div>

        <div className="space-y-5">
          <OwnerStatistics owners={ownersWithBalances} loading={!isReady} />

          <OwnerFilters
            filters={filters}
            onFiltersChange={setFilters}
            properties={portfolioProperties.map((p) => p.name)}
            statusCounts={statusCounts.counts}
            totalCount={statusCounts.total}
          />

          {visibleSelected.length > 0 && (
            <BulkOperations
              selectedCount={visibleSelected.length}
              selectedEmails={filteredOwners
                .filter((row) => visibleSelected.includes(row.owner.id))
                .map((row) => row.owner.contacts.email)}
              onClearSelection={() => setSelectedOwners([])}
              onExportSelected={() =>
                exportOwners(
                  filteredOwners.filter((row) =>
                    visibleSelected.includes(row.owner.id),
                  ),
                  "owners-selected.csv",
                )
              }
            />
          )}

          <OwnerTable
            owners={filteredOwners}
            loading={!isReady}
            selectedOwners={visibleSelected}
            onOwnerSelect={handleOwnerSelect}
            onSelectAll={handleSelectAll}
            onEditOwner={handleEditOwner}
            onDeleteOwner={handleDeleteOwner}
          />
        </div>
      </div>

      {isOwnerModalOpen && (
        <OwnerModal
          owner={editingOwner}
          properties={portfolioProperties}
          units={portfolio.units}
          defaultCondominiumId={preferredId}
          onClose={() => setIsOwnerModalOpen(false)}
          onSave={handleSaveOwner}
        />
      )}
    </div>
  );
}

export default OwnersManagement;
