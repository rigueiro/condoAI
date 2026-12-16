"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import Header from "@/components/ui/header";
import Breadcrumb from "@/components/ui/breadcrumb";
import Button from "@/components/ui/button";
import Select from "@/components/ui/select";
import StatusBadge, { type StatusTone } from "@/components/ui/status-badge";
import Toast, { type ToastTone } from "@/components/ui/toast";
import { useUser } from "@/lib/auth";
import { formatIsoDate } from "@/lib/collections/dates";
import { usePortfolio } from "@/lib/portfolio";
import {
  buildRequestAttentionItems,
  deliverRequestStatusUpdate,
  isOpenRequestStatus,
  requestDisplayTitle,
  REQUEST_STATUSES,
  shouldNotifyRequestStatusChange,
  useRequestUpdateCopy,
  useRequests,
  type ResidentRequest,
  type ResidentRequestStatus,
} from "@/lib/requests";
import AttentionPanel from "./components/attention-panel";

type RequestsTab = "attention" | "inbox";

const STATUS_TONE: Record<ResidentRequestStatus, StatusTone> = {
  pending: "warning",
  "in-review": "primary",
  approved: "success",
  completed: "success",
  rejected: "error",
  cancelled: "neutral",
};

const MANAGER_STATUSES: ResidentRequestStatus[] = [
  "pending",
  "in-review",
  "approved",
  "completed",
  "rejected",
];

function tabFromParam(value: string | null): RequestsTab {
  if (value === "inbox" || value === "attention") return value;
  return "attention";
}

function RequestsContent() {
  const t = useTranslations("requests");
  const locale = useLocale();
  const user = useUser();
  const requestCopy = useRequestUpdateCopy();
  const searchParams = useSearchParams();
  const openOnly = searchParams.get("open") === "1";
  const expandId = searchParams.get("expand");
  const { portfolio } = usePortfolio();
  const { requests, isReady, updateStatus } = useRequests();

  const requestTitle = useCallback(
    (request: ResidentRequest) =>
      requestDisplayTitle(
        request,
        (type) => t(`types.${type}`),
        (facility) => t(`facilities.${facility}`),
      ),
    [t],
  );

  const [tab, setTab] = useState<RequestsTab>(() => {
    if (searchParams.get("expand")) return "inbox";
    if (openOnly) return "inbox";
    return tabFromParam(searchParams.get("tab"));
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [condoFilter, setCondoFilter] = useState("");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<ResidentRequestStatus>("pending");
  const [draftNote, setDraftNote] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ message: string; tone: ToastTone } | null>(
    null,
  );
  const [appliedExpand, setAppliedExpand] = useState<string | null>(null);

  if (!expandId && appliedExpand !== null) {
    setAppliedExpand(null);
  } else if (isReady && expandId && expandId !== appliedExpand) {
    const request = requests.find((row) => row.id === expandId);
    if (request) {
      setAppliedExpand(expandId);
      setTab("inbox");
      setExpandedId(request.id);
      setDraftStatus(
        request.status === "cancelled" ? "in-review" : request.status,
      );
      setDraftNote(request.responseNote ?? "");
    }
  }

  const condoName = useMemo(() => {
    const map = new Map(
      portfolio.condominiums.map((condo) => [condo.id, condo.name]),
    );
    return (id: string) => map.get(id) ?? id;
  }, [portfolio.condominiums]);

  const attentionItems = useMemo(
    () => buildRequestAttentionItems(requests, portfolio.condominiums),
    [portfolio.condominiums, requests],
  );

  const stats = useMemo(() => {
    let open = 0;
    let pending = 0;
    let inReview = 0;
    for (const request of requests) {
      if (isOpenRequestStatus(request.status)) open += 1;
      if (request.status === "pending") pending += 1;
      if (request.status === "in-review") inReview += 1;
    }
    return { open, pending, inReview, total: requests.length };
  }, [requests]);

  const tabs: { key: RequestsTab; count: number }[] = [
    { key: "attention", count: attentionItems.length },
    { key: "inbox", count: stats.total },
  ];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((request) => {
      if (openOnly && !isOpenRequestStatus(request.status)) return false;
      if (statusFilter && request.status !== statusFilter) return false;
      if (condoFilter && request.condominiumId !== condoFilter) return false;
      if (!q) return true;
      const haystack = [
        request.requesterName,
        request.requesterEmail,
        request.unit ?? "",
        request.notes,
        request.subject,
        requestTitle(request),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [requests, statusFilter, condoFilter, search, requestTitle, openOnly]);

  const openRow = (request: ResidentRequest) => {
    setExpandedId(request.id);
    setDraftStatus(
      request.status === "cancelled" ? "in-review" : request.status,
    );
    setDraftNote(request.responseNote ?? "");
  };

  const handleSave = async (request: ResidentRequest) => {
    setBusyId(request.id);
    const previousStatus = request.status;
    const result = await updateStatus(request.id, draftStatus, draftNote);
    setBusyId(null);
    if (!result.ok) {
      setFlash({
        message:
          result.code === "bookingConflict"
            ? t("detail.bookingConflict")
            : t("detail.saveFailed"),
        tone: "warning",
      });
      return;
    }

    const shouldNotify =
      Boolean(user?.email) &&
      shouldNotifyRequestStatusChange(previousStatus, draftStatus);

    if (!shouldNotify) {
      setFlash({ message: t("detail.saved"), tone: "success" });
      setExpandedId(null);
      return;
    }

    const copy = requestCopy.forUpdate(
      { ...request, status: draftStatus, responseNote: draftNote.trim() || null },
      draftStatus,
      draftNote,
      condoName(request.condominiumId),
    );
    const notified = deliverRequestStatusUpdate(user!.email, request, copy);
    setFlash({
      message: notified ? t("detail.savedNotified") : t("detail.notifyFailed"),
      tone: notified ? "success" : "warning",
    });
    setExpandedId(null);
  };

  return (
    <>
      <main className="mx-auto max-w-7xl px-6 py-8">
        <Breadcrumb />

        <div className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
            {t("title")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-text-secondary sm:text-base">
            {t("subtitle")}
          </p>
        </div>

        <div className="mb-6 grid gap-3 sm:grid-cols-4">
          {[
            ["open", stats.open],
            ["pending", stats.pending],
            ["inReview", stats.inReview],
            ["total", stats.total],
          ].map(([key, value]) => (
            <button
              key={key}
              type="button"
              onClick={() =>
                setTab(key === "total" ? "inbox" : "attention")
              }
              className="rounded-xl border border-border-light bg-surface px-4 py-3 text-left transition-smooth hover:border-border-medium"
            >
              <p className="text-xs uppercase tracking-wide text-text-secondary">
                {t(`stats.${key}`)}
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-text-primary">
                {value}
              </p>
            </button>
          ))}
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
          !isReady ? (
            <div className="rounded-xl border border-border-light bg-surface px-4 py-10 text-center text-sm text-text-secondary">
              {t("loading")}
            </div>
          ) : (
            <AttentionPanel items={attentionItems} />
          )
        ) : (
          <>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("filters.search")}
            className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-sm text-text-primary"
          />
          <Select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="sm:w-48"
          >
            <option value="">{t("filters.allStatuses")}</option>
            {REQUEST_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(`statuses.${status}`)}
              </option>
            ))}
          </Select>
          <Select
            value={condoFilter}
            onChange={(event) => setCondoFilter(event.target.value)}
            className="sm:w-56"
          >
            <option value="">{t("filters.allProperties")}</option>
            {portfolio.condominiums.map((condo) => (
              <option key={condo.id} value={condo.id}>
                {condo.name}
              </option>
            ))}
          </Select>
        </div>

        {!isReady ? (
          <div className="rounded-xl border border-border-light bg-surface px-4 py-10 text-center text-sm text-text-secondary">
            {t("loading")}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-border-light bg-surface px-4 py-10 text-center text-sm text-text-secondary">
            {requests.length === 0 ? t("empty") : t("emptyFiltered")}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border-light bg-surface">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-border-light bg-secondary-50 text-text-secondary">
                <tr>
                  <th className="px-4 py-3 font-medium">{t("table.created")}</th>
                  <th className="px-4 py-3 font-medium">{t("table.property")}</th>
                  <th className="px-4 py-3 font-medium">{t("table.requester")}</th>
                  <th className="px-4 py-3 font-medium">{t("table.type")}</th>
                  <th className="px-4 py-3 font-medium">{t("table.unit")}</th>
                  <th className="px-4 py-3 font-medium">{t("table.status")}</th>
                  <th className="px-4 py-3 font-medium">{t("table.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light">
                {filtered.map((request) => {
                  const expanded = expandedId === request.id;
                  return (
                    <tr key={request.id} className="align-top">
                      <td className="px-4 py-3 text-text-secondary tabular-nums">
                        {formatIsoDate(request.createdAt.slice(0, 10), locale)}
                      </td>
                      <td className="px-4 py-3 text-text-primary">
                        {condoName(request.condominiumId)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-text-primary">
                          {request.requesterName}
                        </div>
                        <div className="text-xs text-text-secondary">
                          {request.requesterEmail}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-text-primary">
                        {requestTitle(request)}
                      </td>
                      <td className="px-4 py-3 text-text-secondary">
                        {request.unit ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={STATUS_TONE[request.status]}>
                          {t(`statuses.${request.status}`)}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            expanded ? setExpandedId(null) : openRow(request)
                          }
                        >
                          {expanded ? t("table.close") : t("table.open")}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filtered.map((request) => {
              if (expandedId !== request.id) return null;
              return (
                <div
                  key={`${request.id}-detail`}
                  className="border-t border-border-light px-4 py-4"
                >
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="space-y-2 text-sm">
                      <p>
                        <span className="text-text-secondary">
                          {t("detail.notes")}:{" "}
                        </span>
                        <span className="text-text-primary">
                          {request.notes || "—"}
                        </span>
                      </p>
                      {request.facility && (
                        <p>
                          <span className="text-text-secondary">
                            {t("detail.facility")}:{" "}
                          </span>
                          {t(`facilities.${request.facility}`)}
                        </p>
                      )}
                      {request.requestedDate && (
                        <p>
                          <span className="text-text-secondary">
                            {t("detail.date")}:{" "}
                          </span>
                          {formatIsoDate(request.requestedDate, locale)}
                        </p>
                      )}
                      {request.endDate && (
                        <p>
                          <span className="text-text-secondary">
                            {t("detail.endDate")}:{" "}
                          </span>
                          {formatIsoDate(request.endDate, locale)}
                        </p>
                      )}
                      {request.timeSlot && (
                        <p>
                          <span className="text-text-secondary">
                            {t("detail.timeSlot")}:{" "}
                          </span>
                          {request.timeSlot}
                        </p>
                      )}
                    </div>
                    <div className="space-y-3">
                      <label className="block text-sm">
                        <span className="mb-1 block text-text-secondary">
                          {t("table.status")}
                        </span>
                        <Select
                          value={draftStatus}
                          onChange={(event) =>
                            setDraftStatus(
                              event.target.value as ResidentRequestStatus,
                            )
                          }
                        >
                          {MANAGER_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {t(`statuses.${status}`)}
                            </option>
                          ))}
                        </Select>
                      </label>
                      <label className="block text-sm">
                        <span className="mb-1 block text-text-secondary">
                          {t("detail.response")}
                        </span>
                        <textarea
                          value={draftNote}
                          onChange={(event) => setDraftNote(event.target.value)}
                          rows={3}
                          placeholder={t("detail.responsePlaceholder")}
                          className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-sm text-text-primary"
                        />
                      </label>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busyId === request.id}
                        onClick={() => void handleSave(request)}
                      >
                        {busyId === request.id
                          ? t("detail.saving")
                          : t("detail.save")}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
          </>
        )}
      </main>

      {flash && (
        <Toast
          message={flash.message}
          tone={flash.tone}
          onDismiss={() => setFlash(null)}
        />
      )}
    </>
  );
}

export default function RequestsPage() {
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
        <RequestsContent />
      </Suspense>
    </div>
  );
}
