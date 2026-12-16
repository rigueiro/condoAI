"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import Button from "@/components/ui/button";
import StatusBadge, { type StatusTone } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api/client";
import { formatIsoDate } from "@/lib/collections/dates";
import {
  canPortal,
  type PortalRequest,
} from "@/lib/memberships";
import { isOpenRequestStatus } from "@/lib/requests/storage";
import {
  isResidentRequestType,
  type ResidentRequestStatus,
  type ResidentRequestType,
} from "@/lib/requests/types";
import PortalShell from "../components/portal-shell";
import PageState from "../components/page-state";
import { usePortalCondo, usePortalFetch } from "../components/use-portal-condo";
import PortalSubmitRequestForm from "./submit-form";

type RequestsResponse = {
  requests: PortalRequest[];
};

const STATUS_TONE: Record<ResidentRequestStatus, StatusTone> = {
  pending: "warning",
  "in-review": "primary",
  approved: "success",
  completed: "success",
  rejected: "error",
  cancelled: "neutral",
};

function upsertRequest(
  list: PortalRequest[],
  item: PortalRequest,
): PortalRequest[] {
  const index = list.findIndex((row) => row.id === item.id);
  if (index === -1) return [item, ...list];
  const next = list.slice();
  next[index] = item;
  return next;
}

function requestTitle(
  request: PortalRequest,
  t: ReturnType<typeof useTranslations<"portal.requests">>,
): string {
  if (request.subject.trim()) return request.subject;
  if (request.type === "facility-booking" && request.facility) {
    return `${t(`types.${request.type}`)} · ${t(`facilities.${request.facility}`)}`;
  }
  return t(`types.${request.type}`);
}

export default function PortalRequestsPage() {
  const tReq = useTranslations("portal.requests");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const { condominiumId, selected } = usePortalCondo();
  const typeParam = searchParams.get("type");
  const expandId = searchParams.get("expand");
  const initialType: ResidentRequestType | null = isResidentRequestType(
    typeParam,
  )
    ? typeParam
    : null;

  const { data, error, loading } = usePortalFetch<RequestsResponse>(
    condominiumId
      ? `/api/portal/requests?condominiumId=${encodeURIComponent(condominiumId)}`
      : null,
  );

  const canCreate = Boolean(
    selected && canPortal(selected.role, "createRequest"),
  );
  const [formOpen, setFormOpen] = useState(Boolean(initialType) && canCreate);
  const [overlay, setOverlay] = useState<PortalRequest[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [cancelBusyId, setCancelBusyId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const resetKey = `${condominiumId}:${initialType ?? ""}:${canCreate}`;
  const [seenResetKey, setSeenResetKey] = useState(resetKey);
  const [appliedExpand, setAppliedExpand] = useState<string | null>(null);

  if (resetKey !== seenResetKey) {
    setSeenResetKey(resetKey);
    setOverlay([]);
    setExpandedId(null);
    setCancelError(null);
    setFormOpen(Boolean(initialType) && canCreate);
    setAppliedExpand(null);
  }

  const requests = useMemo(() => {
    let list = data?.requests ?? [];
    for (const item of overlay) list = upsertRequest(list, item);
    return list;
  }, [data?.requests, overlay]);

  if (!expandId && appliedExpand !== null) {
    setAppliedExpand(null);
  } else if (
    !loading &&
    expandId &&
    expandId !== appliedExpand &&
    requests.some((row) => row.id === expandId)
  ) {
    setAppliedExpand(expandId);
    setExpandedId(expandId);
    setFormOpen(false);
  }

  const patch = (request: PortalRequest) => {
    setOverlay((prev) => upsertRequest(prev, request));
  };

  const handleCancel = async (request: PortalRequest) => {
    if (!condominiumId) return;
    if (!window.confirm(tReq("cancelConfirm"))) return;
    setCancelBusyId(request.id);
    setCancelError(null);
    try {
      const result = await apiFetch<{ request: PortalRequest }>(
        "/api/portal/requests",
        {
          method: "PATCH",
          body: JSON.stringify({
            action: "cancel",
            condominiumId,
            requestId: request.id,
          }),
        },
      );
      patch(result.request);
    } catch {
      setCancelError(tReq("cancelFailed"));
    } finally {
      setCancelBusyId(null);
    }
  };

  return (
    <PortalShell title={tReq("title")} subtitle={tReq("subtitle")}>
      {canCreate && selected && (
        <div className="mb-4 flex justify-end">
          <Button
            iconName="Plus"
            onClick={() => setFormOpen(true)}
            disabled={formOpen}
          >
            {tReq("new")}
          </Button>
        </div>
      )}

      {formOpen && selected && (
        <PortalSubmitRequestForm
          key={initialType ?? "new"}
          membership={selected}
          initialType={initialType}
          onClose={() => setFormOpen(false)}
          onCreated={(request) => {
            patch(request);
            setFormOpen(false);
            setExpandedId(request.id);
          }}
        />
      )}

      {loading && requests.length === 0 ? (
        <PageState kind="loading" />
      ) : error && requests.length === 0 ? (
        <PageState kind="error" />
      ) : !requests.length ? (
        <PageState
          kind="empty"
          message={canCreate ? tReq("emptyCanSubmit") : tReq("empty")}
        />
      ) : (
        <ul className="divide-y divide-border-light rounded-lg border border-border-light bg-surface">
          {requests.map((request) => {
            const open = expandedId === request.id;
            const meta = [
              request.unit
                ? `${tReq("unit")}: ${request.unit}`
                : "",
              request.requestedDate
                ? formatIsoDate(request.requestedDate, locale)
                : "",
              request.timeSlot ?? "",
              tReq("requestedOn", {
                date: formatIsoDate(request.createdAt.slice(0, 10), locale),
              }),
            ]
              .filter(Boolean)
              .join(" · ");

            return (
              <li key={request.id} className="px-6 py-4">
                <button
                  type="button"
                  aria-expanded={open}
                  className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  onClick={() => {
                    setExpandedId(open ? null : request.id);
                    setCancelError(null);
                  }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={STATUS_TONE[request.status]}>
                      {tReq(`statuses.${request.status}`)}
                    </StatusBadge>
                    <span className="text-xs text-text-secondary">
                      {tReq(`types.${request.type}`)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-text-primary">
                    {requestTitle(request, tReq)}
                  </p>
                  {meta ? (
                    <p className="mt-1 text-xs text-text-secondary">{meta}</p>
                  ) : null}
                </button>

                {open && (
                  <div className="mt-4 space-y-4 border-t border-border-light pt-4">
                    {request.notes ? (
                      <p className="whitespace-pre-line text-sm text-text-secondary">
                        {request.notes}
                      </p>
                    ) : null}

                    {request.responseNote ? (
                      <div>
                        <h3 className="text-sm font-medium text-text-primary">
                          {tReq("response")}
                        </h3>
                        <p className="mt-1 whitespace-pre-line text-sm text-text-secondary">
                          {request.responseNote}
                        </p>
                      </div>
                    ) : null}

                    {request.isMine &&
                      isOpenRequestStatus(request.status) && (
                        <div className="space-y-2">
                          {cancelError && (
                            <p className="text-sm text-error">{cancelError}</p>
                          )}
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={cancelBusyId === request.id}
                            disabled={cancelBusyId === request.id}
                            onClick={() => void handleCancel(request)}
                          >
                            {cancelBusyId === request.id
                              ? tReq("cancelling")
                              : tReq("cancelRequest")}
                          </Button>
                        </div>
                      )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </PortalShell>
  );
}
