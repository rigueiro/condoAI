"use client";

import { useTranslations } from "next-intl";
import { Building, Building2, LayoutDashboard, Wallet } from "lucide-react";

const PREVIEW_NAV = [
  { key: "navDashboard", icon: LayoutDashboard, active: true },
  { key: "navProperties", icon: Building, active: false },
  { key: "navPayments", icon: Wallet, active: false },
] as const;

const PREVIEW_ROWS = ["row1", "row2", "row3"] as const;

/** Decorative dashboard mock for the landing hero. */
export default function ProductPreview() {
  const t = useTranslations("home.preview");

  return (
    <div
      className="landing-preview relative mx-auto w-full max-w-5xl"
      aria-hidden
    >
      {/* Soft halo behind the frame */}
      <div className="lp-glow absolute -inset-x-16 -top-16 bottom-0 -z-10 [--glow-a:28%] [--glow:var(--lp-blue)]" />

      <div className="lp-glass rounded-t-[2rem] border-b-0 p-2 pb-0 sm:rounded-t-[2.5rem] sm:p-3 sm:pb-0">
        <div
          className="overflow-hidden rounded-t-3xl border border-b-0 border-lp-line bg-lp-surface-solid sm:rounded-t-[1.75rem]"
          style={{ boxShadow: "var(--lp-shadow-lg)" }}
        >
          <div className="flex items-center gap-2 border-b border-lp-line bg-lp-bg-alt px-4 py-3">
            <span className="size-2.5 rounded-full bg-lp-cyan/70" />
            <span className="size-2.5 rounded-full bg-lp-blue/80" />
            <span className="size-2.5 rounded-full bg-lp-line-strong" />
            <div className="ml-3 flex flex-1 items-center justify-between gap-2 rounded-full bg-lp-surface-solid px-3 py-1 text-xs text-lp-muted">
              <span className="truncate">app.condoai.com</span>
              <span className="shrink-0 rounded-full bg-lp-cyan-soft px-2 py-0.5 text-[10px] font-medium text-lp-cyan-text">
                {t("sampleData")}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-[8.5rem_1fr] sm:grid-cols-[11rem_1fr]">
            <aside className="border-r border-lp-line bg-lp-bg-alt/60 px-3 py-4 sm:px-4 sm:py-5">
              <div className="mb-6 flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-xl bg-lp-btn-bg text-lp-btn-fg">
                  <Building2 aria-hidden size={15} />
                </span>
                <span className="font-lp-serif text-base font-semibold text-lp-ink">
                  CondoAI
                </span>
              </div>
              <nav className="space-y-1 text-xs sm:text-sm">
                {PREVIEW_NAV.map((item) => (
                  <div
                    key={item.key}
                    className={`flex items-center gap-2 rounded-xl px-2.5 py-2 ${
                      item.active
                        ? "bg-lp-blue-soft font-medium text-lp-blue-text"
                        : "text-lp-muted"
                    }`}
                  >
                    <item.icon aria-hidden size={14} />
                    {t(item.key)}
                  </div>
                ))}
              </nav>
            </aside>

            <div className="space-y-5 p-4 sm:p-6">
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <Metric
                  label={t("collectionRate")}
                  value={t("collectionValue")}
                  progress={parseFloat(t("collectionValue"))}
                />
                <Metric label={t("properties")} value={t("propertiesValue")} />
                <Metric label={t("outstanding")} value={t("outstandingValue")} />
              </div>

              <div>
                <p className="mb-3 text-xs font-semibold tracking-wide text-lp-muted uppercase">
                  {t("upcomingTitle")}
                </p>
                <ul className="divide-y divide-lp-line border-t border-lp-line">
                  {PREVIEW_ROWS.map((row) => (
                    <li
                      key={row}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-lp-ink sm:text-sm">
                          {t(`${row}Unit`)}
                        </p>
                        <p className="mt-1 inline-block rounded-full bg-lp-cyan-soft px-2 py-0.5 text-[10px] font-medium text-lp-cyan-text sm:text-xs">
                          {t(`${row}Due`)}
                        </p>
                      </div>
                      <span className="shrink-0 font-lp-serif text-base font-semibold text-lp-ink tabular-nums sm:text-lg">
                        {t(`${row}Amount`)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-lp-bg to-transparent sm:h-36" />
    </div>
  );
}

function Metric({
  label,
  value,
  progress,
}: {
  label: string;
  value: string;
  /** 0–100; renders a thin blue gauge under the value. */
  progress?: number;
}) {
  return (
    <div className="rounded-2xl border border-lp-line bg-lp-bg-alt/50 px-2.5 py-3 sm:px-4">
      <p className="truncate text-[10px] text-lp-muted sm:text-xs">{label}</p>
      <p
        className={`mt-1 font-lp-serif text-lg font-semibold tabular-nums sm:text-2xl ${
          progress === undefined ? "text-lp-ink" : "text-lp-blue-text"
        }`}
      >
        {value}
      </p>
      {progress !== undefined && Number.isFinite(progress) ? (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-lp-line">
          <div
            className="h-full rounded-full bg-lp-blue"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}
