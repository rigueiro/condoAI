"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import Button from "@/components/ui/button";
import StatusBadge from "@/components/ui/status-badge";
import {
  exerciseCloseBlocking,
  exerciseCloseChecklist,
  snapshotFromPrestacao,
  type ClosedExercise,
  type FinanceState,
} from "@/lib/finance";
import type { PrestacaoReport } from "@/lib/reports";
import type { QuotaPayment, Unit } from "@/types";
import { useManagerCan } from "@/lib/team";

type Props = {
  report: PrestacaoReport;
  finance: FinanceState;
  units: Unit[];
  quotas: QuotaPayment[];
  closed: ClosedExercise | undefined;
  onClose: (input: {
    condominiumId: string;
    year: number;
    snapshot: ReturnType<typeof snapshotFromPrestacao>;
    note?: string | null;
  }) => Promise<{ ok: true } | { ok: false; code: string }>;
  onReopen: (
    condominiumId: string,
    year: number,
  ) => Promise<{ ok: true } | { ok: false; code: string }>;
};

function ExerciseClosePanel({
  report,
  finance,
  units,
  quotas,
  closed,
  onClose,
  onReopen,
}: Props) {
  const t = useTranslations("reportsAnalytics.exerciseClose");
  const { can } = useManagerCan();
  const canWrite = can("writeFinance");
  const [acknowledgeOutstanding, setAcknowledgeOutstanding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const items = useMemo(
    () =>
      exerciseCloseChecklist({
        finance,
        condominiumId: report.condominiumId,
        year: report.year,
        units,
        quotas,
        prestacao: report,
      }),
    [finance, quotas, report, units],
  );

  const blocked = exerciseCloseBlocking(items, acknowledgeOutstanding);

  const handleClose = async () => {
    setBusy(true);
    setFlash(null);
    const result = await onClose({
      condominiumId: report.condominiumId,
      year: report.year,
      snapshot: snapshotFromPrestacao(report),
    });
    setBusy(false);
    if (!result.ok) {
      setFlash(
        result.code === "exerciseAlreadyClosed" ||
          result.code === "exerciseClosed" ||
          result.code === "exerciseNotClosed"
          ? t(`errors.${result.code}`)
          : t("errors.failed"),
      );
      return;
    }
    setFlash(t("closedOk"));
  };

  const handleReopen = async () => {
    setBusy(true);
    setFlash(null);
    const result = await onReopen(report.condominiumId, report.year);
    setBusy(false);
    if (!result.ok) {
      setFlash(
        result.code === "exerciseAlreadyClosed" ||
          result.code === "exerciseClosed" ||
          result.code === "exerciseNotClosed"
          ? t(`errors.${result.code}`)
          : t("errors.failed"),
      );
      return;
    }
    setAcknowledgeOutstanding(false);
    setFlash(t("reopenedOk"));
  };

  return (
    <section className="mb-6 rounded-xl border border-border-light bg-surface px-5 py-4 print:hidden">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-text-primary">
            {t("title")}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">{t("hint")}</p>
        </div>
        {closed ? (
          <StatusBadge tone="success">{t("statusClosed")}</StatusBadge>
        ) : (
          <StatusBadge tone="warning">{t("statusOpen")}</StatusBadge>
        )}
      </div>

      {closed ? (
        <div className="mt-4 space-y-3 text-sm text-text-secondary">
          <p>
            {t("closedAt", {
              date: closed.closedAt.slice(0, 10),
            })}
          </p>
          <p>
            {t("snapshotLine", {
              expenses: closed.snapshot.expenseTotal.toFixed(2),
              variance: closed.snapshot.variance.toFixed(2),
              outstanding: closed.snapshot.quotasOutstanding.toFixed(2),
            })}
          </p>
          {canWrite && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={busy}
              onClick={() => {
                void handleReopen();
              }}
            >
              {t("reopen")}
            </Button>
          )}
        </div>
      ) : (
        <>
          <ul className="mt-4 space-y-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <span className="text-text-primary">
                  {t(`checklist.${item.id}`)}
                </span>
                <StatusBadge tone={item.ok ? "success" : "warning"}>
                  {item.ok ? t("ok") : t("missing")}
                </StatusBadge>
              </li>
            ))}
          </ul>
          {!items.find((item) => item.id === "collectionsSettled")?.ok && (
            <label className="mt-3 flex items-start gap-2 text-sm text-text-primary">
              <input
                type="checkbox"
                className="mt-1"
                checked={acknowledgeOutstanding}
                onChange={(event) =>
                  setAcknowledgeOutstanding(event.target.checked)
                }
              />
              <span>{t("acknowledgeOutstanding")}</span>
            </label>
          )}
          {canWrite && (
            <div className="mt-4">
              <Button
                type="button"
                size="sm"
                disabled={blocked || busy}
                loading={busy}
                title={blocked ? t("blockedHint") : undefined}
                onClick={() => {
                  void handleClose();
                }}
              >
                {t("close")}
              </Button>
            </div>
          )}
        </>
      )}

      {flash && (
        <p className="mt-3 text-sm text-text-secondary">{flash}</p>
      )}
    </section>
  );
}

export default ExerciseClosePanel;
