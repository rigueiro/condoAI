"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/icon";
import StatusBadge, { type StatusTone } from "@/components/ui/status-badge";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import { formatIsoDate } from "@/lib/collections/dates";
import type { Announcement } from "@/lib/announcements";
import {
  canPortal,
  type PortalBudget,
  type PortalCondominiumInfo,
  type PortalDocument,
  type PortalOccurrence,
  type PortalRequest,
} from "@/lib/memberships";
import type { LedgerMovement } from "@/lib/collections";
import type { OwnerQuota } from "@/lib/collections/quota-progress";
import type { ExerciseReading } from "@/lib/finance/exercise";
import { availableRequestCatalogFor } from "@/lib/requests/catalog";
import { isOpenRequestStatus } from "@/lib/requests/storage";
import CondominiumInfo from "./components/condominium-info";
import ExerciseCard from "./components/exercise-card";
import PortalShell from "./components/portal-shell";
import ChargeSummary from "./components/charge-summary";
import QuotaProgress from "./components/quota-progress";
import { usePortalCondo, usePortalFetch } from "./components/use-portal-condo";

const CLOSED_OCCURRENCE_STATES = new Set([
  "Resolved",
  "Closed",
  "Cancelled",
  "Rejected",
]);

const TILE_ICON_TONE: Record<"default" | "warning" | "primary", string> = {
  default: "bg-secondary-100 text-text-secondary group-hover:bg-primary-50 group-hover:text-primary",
  warning: "bg-warning-50 text-warning",
  primary: "bg-primary-50 text-primary",
};

function ActivityTile({
  href,
  icon,
  title,
  tone = "default",
  children,
}: {
  href: string;
  icon: string;
  title: string;
  tone?: "default" | "warning" | "primary";
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col justify-between rounded-xl border border-border-light bg-surface p-4 shadow-card transition-smooth hover:border-primary-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-smooth ${TILE_ICON_TONE[tone]}`}
          >
            <Icon name={icon} size={16} aria-hidden="true" />
          </span>
          <h3 className="truncate text-sm font-semibold text-text-primary">
            {title}
          </h3>
        </div>
        <Icon
          name="ChevronRight"
          size={16}
          aria-hidden="true"
          className="mt-1 shrink-0 text-secondary-300 transition-smooth group-hover:translate-x-0.5 group-hover:text-primary"
        />
      </div>
      <div className="mt-3 text-sm text-text-secondary">{children}</div>
    </Link>
  );
}

export default function PortalHomePage() {
  const t = useTranslations("portal");
  const tBoard = useTranslations("board");
  const locale = useLocale();
  const { formatCurrency } = useFormatCurrency();
  const { selected, condominiumId } = usePortalCondo();
  const condoQs = selected ? `?condo=${selected.condominiumId}` : "";

  const can = (action: Parameters<typeof canPortal>[1]) =>
    Boolean(selected && canPortal(selected.role, action));
  const pathFor = (resource: string, allowed: boolean) =>
    condominiumId && allowed
      ? `/api/portal/${resource}?condominiumId=${encodeURIComponent(condominiumId)}`
      : null;

  const showBalance = can("readExtract") && Boolean(selected?.ownerId);
  const extract = usePortalFetch<{
    movements: LedgerMovement[];
    quotas: OwnerQuota[];
  }>(pathFor("extract", showBalance));
  const announcements = usePortalFetch<{ announcements: Announcement[] }>(
    pathFor("announcements", can("readAnnouncements")),
  );
  const occurrences = usePortalFetch<{ occurrences: PortalOccurrence[] }>(
    pathFor("occurrences", can("readOccurrences")),
  );
  const documents = usePortalFetch<{ documents: PortalDocument[] }>(
    pathFor("documents", can("readDocuments")),
  );
  const budget = usePortalFetch<{ budget: PortalBudget | null }>(
    pathFor("budget", can("readBudget")),
  );
  const exercise = usePortalFetch<{ exercise: ExerciseReading }>(
    pathFor("exercise", can("readExercise")),
  );
  const condominium = usePortalFetch<{ condominium: PortalCondominiumInfo }>(
    pathFor("condominium", can("readCondominiumInfo")),
  );
  const canReadRequests = can("readRequests");
  const requests = usePortalFetch<{ requests: PortalRequest[] }>(
    pathFor("requests", canReadRequests),
  );

  if (!selected) {
    return <PortalShell title={t("home.title")}>{null}</PortalShell>;
  }

  const balance = extract.data?.movements.at(-1)?.balance ?? 0;
  const owes = balance > 0;
  const hasCredit = balance < 0;
  const balanceTone = owes
    ? "text-error"
    : hasCredit
      ? "text-success"
      : "text-text-primary";
  const balanceBadgeTone: StatusTone = owes
    ? "error"
    : hasCredit
      ? "success"
      : "success";

  const latestAnnouncement = announcements.data?.announcements[0];
  const openOccurrences = (occurrences.data?.occurrences ?? []).filter(
    (item) => !CLOSED_OCCURRENCE_STATES.has(item.status),
  ).length;
  const budgetData = budget.data?.budget ?? null;
  const board = selected.board;

  const activityTiles: ReactNode[] = [];
  if (can("readAnnouncements")) {
    activityTiles.push(
      <ActivityTile
        key="announcements"
        href={`/portal/announcements${condoQs}`}
        icon="Bell"
        title={t("nav.announcements")}
        tone={latestAnnouncement ? "primary" : "default"}
      >
        {latestAnnouncement ? (
          <>
            <p className="line-clamp-2 font-medium text-text-primary">
              {latestAnnouncement.subject}
            </p>
            {latestAnnouncement.sentAt && (
              <p className="mt-1 text-xs text-text-secondary">
                {formatIsoDate(latestAnnouncement.sentAt, locale)}
              </p>
            )}
          </>
        ) : (
          t("home.announcementsEmpty")
        )}
      </ActivityTile>,
    );
  }
  if (can("readOccurrences")) {
    activityTiles.push(
      <ActivityTile
        key="occurrences"
        href={`/portal/occurrences${condoQs}`}
        icon="Wrench"
        title={t("nav.occurrences")}
        tone={openOccurrences > 0 ? "warning" : "default"}
      >
        {openOccurrences > 0 ? (
          <p className="font-medium text-text-primary">
            {t("home.occurrencesOpen", { count: openOccurrences })}
          </p>
        ) : can("createOccurrence") ? (
          t("home.occurrencesNoneCanReport")
        ) : (
          t("home.occurrencesNone")
        )}
      </ActivityTile>,
    );
  }
  if (can("readDocuments")) {
    activityTiles.push(
      <ActivityTile
        key="documents"
        href={`/portal/documents${condoQs}`}
        icon="FileText"
        title={t("nav.documents")}
      >
        {documents.data?.documents.length ? (
          <p className="font-medium text-text-primary">
            {t("home.documentsCount", {
              count: documents.data.documents.length,
            })}
          </p>
        ) : (
          t("home.documentsEmpty")
        )}
      </ActivityTile>,
    );
  }
  if (can("readBudget")) {
    activityTiles.push(
      <ActivityTile
        key="budget"
        href={`/portal/budget${condoQs}`}
        icon="Landmark"
        title={t("nav.budget")}
        tone={budgetData?.status === "draft" ? "warning" : "default"}
      >
        {budgetData ? (
          <p
            className={`font-medium ${
              budgetData.status === "draft"
                ? "text-warning"
                : "text-text-primary"
            }`}
          >
            {budgetData.status === "draft"
              ? t("home.budgetDraft", { year: budgetData.year })
              : t("home.budgetApproved", { year: budgetData.year })}
          </p>
        ) : (
          t("home.budgetEmpty")
        )}
      </ActivityTile>,
    );
  }

  const activityGridClass =
    activityTiles.length === 3
      ? "grid gap-4 sm:grid-cols-3"
      : activityTiles.length === 1
        ? "grid gap-4"
        : "grid gap-4 sm:grid-cols-2";

  const requestCatalog = canReadRequests
    ? availableRequestCatalogFor(selected.role).filter((entry) => entry.featured)
    : [];
  const openRequestCount = (requests.data?.requests ?? []).filter((request) =>
    isOpenRequestStatus(request.status),
  ).length;

  const reportAction = can("createOccurrence") ? (
    <Link
      href={`/portal/occurrences${condoQs}`}
      className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-white transition-smooth hover:bg-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <Icon name="Plus" size={15} aria-hidden="true" />
      {t("occurrences.report")}
    </Link>
  ) : undefined;

  return (
    <PortalShell
      eyebrow={t("nav.portal")}
      title={selected.condominiumName}
      action={reportAction}
    >
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Primary column: personal account, management year, building activity */}
        <div className="min-w-0 space-y-6 lg:col-span-8">
          {showBalance && (
            <section
              aria-labelledby="portal-balance-heading"
              className="rounded-xl border border-border-light bg-surface p-6 shadow-card"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      id="portal-balance-heading"
                      className="text-sm font-semibold text-text-secondary"
                    >
                      {t("home.balanceTitle")}
                    </h2>
                    {selected.unitLabels.map((label) => (
                      <span
                        key={label}
                        className="rounded-md bg-secondary-100 px-2 py-0.5 text-xs font-medium text-text-primary"
                      >
                        {label}
                      </span>
                    ))}
                  </div>

                  {extract.loading ? (
                    <p className="mt-2 text-sm text-text-secondary">
                      {t("loading")}
                    </p>
                  ) : extract.error ? (
                    <p className="mt-2 text-sm text-error">{t("loadError")}</p>
                  ) : (
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <p
                        className={`text-3xl font-bold tabular-nums sm:text-4xl ${balanceTone}`}
                      >
                        {formatCurrency(Math.abs(balance))}
                      </p>
                      <StatusBadge tone={balanceBadgeTone}>
                        {owes
                          ? t("home.balanceDue")
                          : hasCredit
                            ? t("home.balanceCredit")
                            : t("home.balanceClear")}
                      </StatusBadge>
                    </div>
                  )}
                </div>

                <Link
                  href={`/portal/extract${condoQs}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border-light bg-surface px-3.5 py-2 text-sm font-medium text-primary transition-smooth hover:border-primary-100 hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {t("home.viewStatement")}
                  <Icon name="ArrowRight" size={15} aria-hidden="true" />
                </Link>
              </div>

              {extract.data && (
                <div className="mt-5 space-y-5">
                  <QuotaProgress quotas={extract.data.quotas} embedded />
                  <ChargeSummary movements={extract.data.movements} embedded />
                </div>
              )}
            </section>
          )}

          {can("readExtract") && !selected.ownerId && (
            <p className="flex items-center gap-2.5 rounded-xl border border-border-light bg-surface px-5 py-4 text-sm text-text-secondary shadow-card">
              <Icon
                name="Info"
                size={16}
                aria-hidden="true"
                className="shrink-0 text-text-secondary"
              />
              <span>{t("home.extractUnavailable")}</span>
            </p>
          )}

          {can("readExercise") &&
            (exercise.loading ? (
              <p className="rounded-xl border border-border-light bg-surface px-6 py-5 text-sm text-text-secondary shadow-card">
                {t("exercise.loading")}
              </p>
            ) : exercise.error ? (
              <p className="rounded-xl border border-border-light bg-surface px-6 py-5 text-sm text-error shadow-card">
                {t("loadError")}
              </p>
            ) : exercise.data?.exercise ? (
              <ExerciseCard reading={exercise.data.exercise} />
            ) : null)}

          {requestCatalog.length > 0 && (
            <section aria-labelledby="portal-requests-heading">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2
                    id="portal-requests-heading"
                    className="text-xs font-semibold uppercase tracking-wide text-text-secondary"
                  >
                    {t("home.requestsTitle")}
                  </h2>
                  <p className="mt-1 text-sm text-text-secondary">
                    {t("home.requestsHint")}
                  </p>
                </div>
                <Link
                  href={`/portal/requests${condoQs}`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {openRequestCount > 0
                    ? t("home.requestsOpen", { count: openRequestCount })
                    : t("home.viewRequests")}
                  <Icon name="ArrowRight" size={14} aria-hidden="true" />
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {requestCatalog.map((entry) => (
                  <Link
                    key={entry.type}
                    href={`/portal/requests${condoQs}${condoQs ? "&" : "?"}type=${entry.type}`}
                    className="group flex items-start gap-3 rounded-xl border border-border-light bg-surface p-4 shadow-card transition-smooth hover:border-primary-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary transition-smooth group-hover:bg-primary group-hover:text-white">
                      <Icon name={entry.icon} size={16} aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-text-primary">
                        {t(`requests.types.${entry.type}`)}
                      </span>
                      <span className="mt-0.5 block text-xs text-text-secondary">
                        {t(`requests.typeHints.${entry.type}`)}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {activityTiles.length > 0 && (
            <section aria-labelledby="portal-activity-heading">
              <h2
                id="portal-activity-heading"
                className="mb-3 text-xs font-semibold uppercase tracking-wide text-text-secondary"
              >
                {t("home.activityTitle")}
              </h2>
              <div className={activityGridClass}>{activityTiles}</div>
            </section>
          )}
        </div>

        {/* Reference sidebar: bank accounts / NIF + board mandate */}
        <aside className="min-w-0 space-y-5 lg:col-span-4">
          {can("readCondominiumInfo") &&
            (condominium.loading ? (
              <p className="rounded-xl border border-border-light bg-surface px-5 py-4 text-sm text-text-secondary shadow-card">
                {t("condominium.loading")}
              </p>
            ) : condominium.error ? (
              <p className="rounded-xl border border-border-light bg-surface px-5 py-4 text-sm text-error shadow-card">
                {t("loadError")}
              </p>
            ) : condominium.data?.condominium ? (
              <CondominiumInfo info={condominium.data.condominium} />
            ) : null)}

          <section
            aria-labelledby="portal-board-heading"
            className="rounded-xl border border-border-light bg-surface p-5 shadow-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="portal-board-heading"
                className="flex items-center gap-2 text-sm font-semibold text-text-primary"
              >
                <Icon
                  name="Users"
                  size={16}
                  aria-hidden="true"
                  className="text-text-secondary"
                />
                {t("home.boardTitle")}
              </h2>
              {board && (
                <StatusBadge
                  tone={board.status === "active" ? "success" : "neutral"}
                >
                  {tBoard(`statuses.${board.status}`)}
                </StatusBadge>
              )}
            </div>

            {board && (
              <p className="mt-1.5 text-xs text-text-secondary">
                {t("home.boardTerm", {
                  start: formatIsoDate(board.startsOn, locale),
                  end: formatIsoDate(board.endsOn, locale),
                })}
              </p>
            )}

            {!board ? (
              <p className="mt-2.5 text-sm text-text-secondary">
                {t("home.boardEmpty")}
              </p>
            ) : (
              <ul className="mt-3.5 divide-y divide-border-light text-sm">
                {board.seats.map((seat) => (
                  <li
                    key={`${seat.office}-${seat.name}`}
                    className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0"
                  >
                    <span className="font-medium text-text-primary">
                      {seat.name}
                    </span>
                    <span className="text-xs text-text-secondary">
                      {tBoard(`offices.${seat.office}`)}
                      {seat.canSignSummons && ` · ${t("home.boardSigner")}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </PortalShell>
  );
}
