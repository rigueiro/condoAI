"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import Header from "@/components/ui/header";
import Breadcrumb from "@/components/ui/breadcrumb";
import Button from "@/components/ui/button";
import Icon from "@/components/icon";
import Toast from "@/components/ui/toast";
import { Link } from "@/i18n/navigation";
import { usePortfolio } from "@/lib/portfolio";
import { useCompliance } from "@/lib/compliance";
import { useAssemblies } from "@/lib/assemblies";
import { useFinance } from "@/lib/finance";
import { useOperations } from "@/lib/operations";
import { useWorks } from "@/lib/works";
import {
  buildDocumentArchive,
  canAttachArchiveFile,
  countMissingDocumentFiles,
  DOCUMENT_TAB_KEYS,
  documentSourceHref,
  isCorePropertyDocument,
  isMissingDocumentFile,
  mergeDocumentArchive,
  useDocuments,
  type DocumentsTab,
  type ManagerDocument,
} from "@/lib/documents";
import {
  complianceFileLabel,
  openComplianceDocument,
} from "@/lib/compliance/files";
import { useDocumentSubtitle } from "@/lib/documents/use-document-subtitle";
import AttachDocumentModal from "./components/attach-document-modal";
import CoreDocumentModal from "./components/core-document-modal";
import UploadDocumentModal from "./components/upload-document-modal";
import { useManagerCan } from "@/lib/team";

function filterBySearch<T>(
  items: T[],
  searchLower: string,
  textFor: (item: T) => string,
): T[] {
  if (!searchLower) return items;
  return items.filter((item) =>
    textFor(item).toLowerCase().includes(searchLower),
  );
}

function DocumentsContent() {
  const t = useTranslations("documents");
  const searchParams = useSearchParams();
  const subtitleLabel = useDocumentSubtitle();
  const { portfolio, upsertCondominium } = usePortfolio();
  const { policies, certificates } = useCompliance();
  const { assemblies } = useAssemblies();
  const { expenses } = useFinance();
  const { contracts } = useOperations();
  const { projects } = useWorks();
  const { state: documentsState, upsert, remove, refresh } = useDocuments();
  const { can } = useManagerCan();
  const canWriteDocs = can("writeDocuments");
  const canWritePortfolio = can("writePortfolio");

  const condominiums = portfolio.condominiums;
  const [condoFilter, setCondoFilter] = useState<string>("");
  const [tab, setTab] = useState<DocumentsTab>("all");
  const [search, setSearch] = useState("");
  const [missingOnly, setMissingOnly] = useState(
    () => searchParams.get("missing") === "1",
  );
  const [coreEdit, setCoreEdit] = useState<{
    condominiumId: string;
    kind: "constitutive-title" | "internal-regulations";
  } | null>(null);
  const [attachDoc, setAttachDoc] = useState<ManagerDocument | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const dismissFlash = useCallback(() => setFlash(null), []);

  const condoOptions = useMemo(
    () => condominiums.map((c) => ({ id: c.id, name: c.name })),
    [condominiums],
  );

  const condoNameById = useMemo(
    () => new Map(condoOptions.map((c) => [c.id, c.name])),
    [condoOptions],
  );

  const nameOf = (id: string) => condoNameById.get(id) ?? id;
  const searchLower = search.trim().toLowerCase();
  const showCondoColumn = !condoFilter;

  const archive = useMemo(() => {
    const projected = buildDocumentArchive({
      condominiums,
      policies,
      certificates,
      assemblies,
      expenses,
      contracts,
      worksProjects: projects,
      condominiumId: condoFilter || null,
    });
    const stored = documentsState.documents.filter(
      (doc) => !condoFilter || doc.condominiumId === condoFilter,
    );
    return mergeDocumentArchive(projected, stored);
  }, [
    assemblies,
    certificates,
    condominiums,
    condoFilter,
    contracts,
    documentsState.documents,
    expenses,
    policies,
    projects,
  ]);

  const filtered = useMemo(() => {
    const byTab =
      tab === "all" ? archive : archive.filter((doc) => doc.kind === tab);
    const byMissing = missingOnly
      ? byTab.filter(isMissingDocumentFile)
      : byTab;
    return filterBySearch(byMissing, searchLower, (doc) => {
      const condoName =
        condoNameById.get(doc.condominiumId) ?? doc.condominiumId;
      return `${doc.title} ${doc.subtitle ?? ""} ${subtitleLabel(doc) ?? ""} ${condoName} ${t(`kinds.${doc.kind}`)}`;
    });
  }, [
    archive,
    condoNameById,
    missingOnly,
    searchLower,
    tab,
    t,
    subtitleLabel,
  ]);

  const { tabs, withFileCount, missingCount } = useMemo(() => {
    const counts = new Map<DocumentsTab, number>([["all", archive.length]]);
    let files = 0;
    for (const doc of archive) {
      if (doc.file) files += 1;
      counts.set(doc.kind, (counts.get(doc.kind) ?? 0) + 1);
    }
    return {
      withFileCount: files,
      missingCount: countMissingDocumentFiles(archive),
      tabs: DOCUMENT_TAB_KEYS.map((key) => ({
        key,
        count: counts.get(key) ?? 0,
      })),
    };
  }, [archive]);

  const editingCondo = coreEdit
    ? condominiums.find((c) => c.id === coreEdit.condominiumId)
    : undefined;

  const handleCoreSave = (condominium: Parameters<typeof upsertCondominium>[0]) => {
    upsertCondominium(condominium);
    setCoreEdit(null);
    refresh();
    setFlash(t("flash.saved"));
  };

  const fileCell = (doc: ManagerDocument) => {
    const label = complianceFileLabel(doc.file);
    if (doc.textOnly && !doc.file) {
      return (
        <span className="inline-flex items-center gap-1 text-xs text-text-secondary">
          <Icon name="FileText" size={14} />
          {t("table.textOnly")}
        </span>
      );
    }
    if (!doc.file || !label) {
      return <span className="text-text-secondary">{t("table.noFile")}</span>;
    }
    return (
      <button
        type="button"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        onClick={() => openComplianceDocument(doc.file!)}
      >
        <Icon name="Paperclip" size={14} />
        {t("table.viewFile", { type: label })}
      </button>
    );
  };

  const actionCell = (doc: ManagerDocument) => (
    <div className="flex justify-end gap-1">
      {isCorePropertyDocument(doc.kind) && canWritePortfolio && (
        <button
          type="button"
          className="rounded-lg p-2 text-text-secondary hover:bg-secondary-50 hover:text-text-primary"
          title={t("table.upload")}
          onClick={() => {
            if (!isCorePropertyDocument(doc.kind)) return;
            setCoreEdit({
              condominiumId: doc.condominiumId,
              kind: doc.kind,
            });
          }}
        >
          <Icon name="Upload" size={16} />
        </button>
      )}
      {canWriteDocs && canAttachArchiveFile(doc) && (
        <button
          type="button"
          className="rounded-lg p-2 text-text-secondary hover:bg-secondary-50 hover:text-text-primary"
          title={t("table.attach")}
          onClick={() => setAttachDoc(doc)}
        >
          <Icon name="Paperclip" size={16} />
        </button>
      )}
      {doc.source === "documents" && canWriteDocs && (
        <button
          type="button"
          className="rounded-lg p-2 text-text-secondary hover:bg-secondary-50 hover:text-error"
          title={t("table.delete")}
          onClick={() => {
            void (async () => {
              if (!window.confirm(t("table.confirmDelete"))) return;
              const ok = await remove(doc.id);
              if (ok) setFlash(t("flash.deleted"));
            })();
          }}
        >
          <Icon name="Trash2" size={16} />
        </button>
      )}
      {doc.source !== "documents" && (
        <Link
          href={documentSourceHref(doc)}
          className="rounded-lg p-2 text-text-secondary hover:bg-secondary-50 hover:text-text-primary"
          title={t("table.manage")}
        >
          <Icon name="ExternalLink" size={16} />
        </Link>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
        <Breadcrumb />

        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
              {t("title")}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-text-secondary sm:text-base">
              {t("subtitle")}
            </p>
          </div>
          {canWriteDocs && condoOptions.length > 0 && (
            <Button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="shrink-0"
            >
              <Icon name="Upload" size={16} className="mr-2" />
              {t("upload.cta")}
            </Button>
          )}
        </div>

        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              key: "total" as const,
              label: t("stats.total"),
              value: archive.length,
              icon: "FolderOpen",
              onClick: () => setMissingOnly(false),
            },
            {
              key: "withFile" as const,
              label: t("stats.withFile"),
              value: withFileCount,
              icon: "Paperclip",
              onClick: () => setMissingOnly(false),
            },
            {
              key: "missing" as const,
              label: t("stats.missing"),
              value: missingCount,
              icon: "AlertTriangle",
              onClick: () => setMissingOnly(true),
            },
          ].map((stat) => (
            <button
              key={stat.key}
              type="button"
              onClick={stat.onClick}
              className={`rounded-xl border bg-surface px-4 py-3 text-left transition-smooth ${
                stat.key === "missing" && missingOnly
                  ? "border-primary"
                  : "border-border-light hover:border-border-medium"
              }`}
            >
              <div className="flex items-center gap-2 text-text-secondary">
                <Icon name={stat.icon} size={16} />
                <span className="text-xs font-medium uppercase tracking-wide">
                  {stat.label}
                </span>
              </div>
              <p className="mt-2 text-2xl font-semibold text-text-primary">
                {stat.value}
              </p>
            </button>
          ))}
        </div>

        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Icon
              name="Search"
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("filters.search")}
              className="w-full rounded-lg border border-border-medium bg-surface py-2 pl-9 pr-3 text-sm text-text-primary focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <select
            value={condoFilter}
            aria-label={t("filters.allProperties")}
            onChange={(e) => setCondoFilter(e.target.value)}
            className="rounded-lg border border-border-medium bg-surface px-3 py-2 text-sm text-text-primary focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary sm:w-56"
          >
            <option value="">{t("filters.allProperties")}</option>
            {condoOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setMissingOnly((value) => !value)}
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition-smooth ${
              missingOnly
                ? "border-primary bg-primary-50 text-primary"
                : "border-border-medium bg-surface text-text-secondary hover:text-text-primary"
            }`}
          >
            {t("filters.missing")}
          </button>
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

        <div className="overflow-x-auto rounded-xl border border-border-light bg-surface">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border-light bg-secondary-50 text-xs uppercase text-text-secondary">
              <tr>
                {showCondoColumn && (
                  <th className="px-4 py-3 font-medium">
                    {t("table.condominium")}
                  </th>
                )}
                <th className="px-4 py-3 font-medium">{t("table.kind")}</th>
                <th className="px-4 py-3 font-medium">{t("table.title")}</th>
                <th className="px-4 py-3 font-medium">{t("table.date")}</th>
                <th className="px-4 py-3 font-medium">{t("table.file")}</th>
                <th className="px-4 py-3 text-right font-medium">
                  {t("table.actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={showCondoColumn ? 6 : 5}
                    className="px-4 py-8 text-center text-text-secondary"
                  >
                    {t("table.empty")}
                  </td>
                </tr>
              ) : (
                filtered.map((doc) => (
                  <tr key={doc.id}>
                    {showCondoColumn && (
                      <td className="px-4 py-3 text-text-primary">
                        {nameOf(doc.condominiumId)}
                      </td>
                    )}
                    <td className="px-4 py-3 text-text-secondary">
                      {t(`kinds.${doc.kind}`)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-text-primary">
                        {doc.title}
                      </p>
                      {subtitleLabel(doc) && (
                        <p className="mt-0.5 text-xs text-text-secondary">
                          {subtitleLabel(doc)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {doc.date ?? "—"}
                    </td>
                    <td className="px-4 py-3">{fileCell(doc)}</td>
                    <td className="px-4 py-3 text-right">{actionCell(doc)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      {editingCondo && coreEdit && (
        <CoreDocumentModal
          condominium={editingCondo}
          kind={coreEdit.kind}
          onClose={() => setCoreEdit(null)}
          onSave={handleCoreSave}
        />
      )}

      {uploadOpen && (
        <UploadDocumentModal
          condominiums={condoOptions}
          defaultCondominiumId={condoFilter || undefined}
          onClose={() => setUploadOpen(false)}
          onSave={async (input) => {
            const ok = await upsert(input);
            if (ok) setFlash(t("flash.saved"));
            return ok;
          }}
        />
      )}

      {attachDoc && (
        <AttachDocumentModal
          document={attachDoc}
          condominiumName={nameOf(attachDoc.condominiumId)}
          onClose={() => setAttachDoc(null)}
          onSave={async (input) => {
            const ok = await upsert(input);
            if (ok) setFlash(t("flash.attached"));
            return ok;
          }}
        />
      )}

      {flash && (
        <Toast message={flash} tone="success" onDismiss={dismissFlash} />
      )}
    </div>
  );
}

function DocumentsPage() {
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
        <DocumentsContent />
      </Suspense>
    </div>
  );
}

export default DocumentsPage;
