"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/icon";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import { formatIsoDate } from "@/lib/collections/dates";
import type { Announcement } from "@/lib/announcements";
import {
  canPortal,
  type PortalBudget,
  type PortalDocument,
  type PortalOccurrence,
} from "@/lib/memberships";
import type { LedgerMovement } from "@/lib/collections";
import type { OwnerQuota } from "@/lib/collections/quota-progress";
import type { ExerciseReading } from "@/lib/finance/exercise";
import ExerciseCard from "./components/exercise-card";
import PortalShell from "./components/portal-shell";
import QuotaProgress from "./components/quota-progress";
import { usePortalCondo, usePortalFetch } from "./components/use-portal-condo";

const CLOSED_OCCURRENCE_STATES = new Set([
  "Resolved",
  "Closed",
  "Cancelled",
  "Rejected",
]);

const TILE_CLASS =
  "group flex flex-col rounded-lg border border-border-light bg-surface p-5 transition-smooth hover:border-primary-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

function Tile({
  href,
  icon,
  title,
  children,
}: {
  href: string;
  icon: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={TILE_CLASS}>
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
          <Icon name={icon} size={16} className="text-text-secondary" />
          {title}
        </h2>
        <Icon
          name="ChevronRight"
          size={16}
          className="text-secondary-300 transition-smooth group-hover:text-primary"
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
  }>(
    pathFor("extract", showBalance),
  );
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

  const latestAnnouncement = announcements.data?.announcements[0];
  const openOccurrences = (occurrences.data?.occurrences ?? []).filter(
    (item) => !CLOSED_OCCURRENCE_STATES.has(item.status),
  ).length;
  const budgetData = budget.data?.budget ?? null;
  const board = selected.board;

  return (
    <PortalShell title={t("home.title")} subtitle={selected.address}>
      <div className="space-y-4">
        {can("readExercise") &&
          (exercise.loading ? (
            <p className="rounded-lg border border-border-light bg-surface px-6 py-5 text-sm text-text-secondary">
              {t("exercise.loading")}
            </p>
          ) : exercise.error ? (
            <p className="rounded-lg border border-border-light bg-surface px-6 py-5 text-sm text-error">
              {t("loadError")}
            </p>
          ) : exercise.data?.exercise ? (
            <ExerciseCard reading={exercise.data.exercise} />
          ) : null)}

        {showBalance && (
          <Link
            href={`/portal/extract${condoQs}`}
            className="block rounded-lg border border-border-light bg-surface p-6 transition-smooth hover:border-primary-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm text-text-secondary">
                  {t("home.balanceTitle")}
                  {selected.unitLabels.length > 0 &&
                    ` · ${selected.unitLabels.join(", ")}`}
                </p>
                {extract.loading ? (
                  <p className="mt-1 text-sm text-text-secondary">
                    {t("loading")}
                  </p>
                ) : extract.error ? (
                  <p className="mt-1 text-sm text-error">{t("loadError")}</p>
                ) : (
                  <>
                    <p
                      className={`mt-1 text-4xl font-bold tabular-nums ${balanceTone}`}
                    >
                      {formatCurrency(Math.abs(balance))}
                    </p>
                    <p className="mt-1 text-sm text-text-secondary">
                      {owes
                        ? t("home.balanceDue")
                        : hasCredit
                          ? t("home.balanceCredit")
                          : t("home.balanceClear")}
                    </p>
                  </>
                )}
              </div>
              <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                {t("home.viewStatement")}
                <Icon name="ArrowRight" size={16} />
              </span>
            </div>
          </Link>
        )}

        {showBalance && extract.data && (
          <QuotaProgress quotas={extract.data.quotas} />
        )}

        {can("readExtract") && !selected.ownerId && (
          <p className="rounded-lg border border-border-light bg-surface px-5 py-4 text-sm text-text-secondary">
            {t("home.extractUnavailable")}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2">
          {can("readAnnouncements") && (
            <Tile
              href={`/portal/announcements${condoQs}`}
              icon="Bell"
              title={t("nav.announcements")}
            >
              {latestAnnouncement ? (
                <>
                  <p className="truncate font-medium text-text-primary">
                    {latestAnnouncement.subject}
                  </p>
                  {latestAnnouncement.sentAt && (
                    <p className="mt-0.5 text-xs">
                      {formatIsoDate(latestAnnouncement.sentAt, locale)}
                    </p>
                  )}
                </>
              ) : (
                t("home.announcementsEmpty")
              )}
            </Tile>
          )}

          {can("readOccurrences") && (
            <Tile
              href={`/portal/occurrences${condoQs}`}
              icon="Wrench"
              title={t("nav.occurrences")}
            >
              {openOccurrences > 0 ? (
                <span className="font-medium text-text-primary">
                  {t("home.occurrencesOpen", { count: openOccurrences })}
                </span>
              ) : can("createOccurrence") ? (
                t("home.occurrencesNoneCanReport")
              ) : (
                t("home.occurrencesNone")
              )}
            </Tile>
          )}

          {can("readDocuments") && (
            <Tile
              href={`/portal/documents${condoQs}`}
              icon="FileText"
              title={t("nav.documents")}
            >
              {documents.data?.documents.length ? (
                <span className="font-medium text-text-primary">
                  {t("home.documentsCount", {
                    count: documents.data.documents.length,
                  })}
                </span>
              ) : (
                t("home.documentsEmpty")
              )}
            </Tile>
          )}

          {can("readBudget") && (
            <Tile
              href={`/portal/budget${condoQs}`}
              icon="Landmark"
              title={t("nav.budget")}
            >
              {budgetData ? (
                <span
                  className={`font-medium ${
                    budgetData.status === "draft"
                      ? "text-warning"
                      : "text-text-primary"
                  }`}
                >
                  {budgetData.status === "draft"
                    ? t("home.budgetDraft", { year: budgetData.year })
                    : t("home.budgetApproved", { year: budgetData.year })}
                </span>
              ) : (
                t("home.budgetEmpty")
              )}
            </Tile>
          )}
        </div>

        <section className="rounded-lg border border-border-light bg-surface p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-text-primary">
              {t("home.boardTitle")}
            </h2>
            {board && (
              <p className="text-xs text-text-secondary">
                {t("home.boardTerm", {
                  start: formatIsoDate(board.startsOn, locale),
                  end: formatIsoDate(board.endsOn, locale),
                })}
                {" · "}
                {tBoard(`statuses.${board.status}`)}
              </p>
            )}
          </div>
          {!board ? (
            <p className="mt-2 text-sm text-text-secondary">
              {t("home.boardEmpty")}
            </p>
          ) : (
            <ul className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {board.seats.map((seat) => (
                <li
                  key={`${seat.office}-${seat.name}`}
                  className="flex items-baseline justify-between gap-2"
                >
                  <span className="text-text-primary">{seat.name}</span>
                  <span className="text-xs text-text-secondary">
                    {tBoard(`offices.${seat.office}`)}
                    {seat.canSignSummons && ` · ${t("home.boardSigner")}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
