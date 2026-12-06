"use client";

import { Link } from "@/i18n/navigation";
import Icon from "@/components/icon";

export type MetricTone = "default" | "success" | "warning" | "error";

export type DashboardMetric = {
  id: string;
  label: string;
  value: string;
  hint: string;
  icon: string;
  tone: MetricTone;
  href?: string;
};

const TONE_ICON_BG: Record<MetricTone, string> = {
  default: "bg-primary-100",
  success: "bg-success-100",
  warning: "bg-warning-100",
  error: "bg-error-100",
};

const TONE_ICON_COLOR: Record<MetricTone, string> = {
  default: "var(--color-primary)",
  success: "var(--color-success)",
  warning: "var(--color-warning)",
  error: "var(--color-error)",
};

const TONE_HINT: Record<MetricTone, string> = {
  default: "text-text-secondary",
  success: "text-success",
  warning: "text-warning",
  error: "text-error",
};

const TONE_EDGE: Record<MetricTone, string> = {
  default: "border-l-primary",
  success: "border-l-success",
  warning: "border-l-warning",
  error: "border-l-error",
};

function MetricCard({ metric, loading }: { metric: DashboardMetric; loading: boolean }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-text-secondary">{metric.label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-text-primary">
            {loading ? "—" : metric.value}
          </p>
        </div>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${TONE_ICON_BG[metric.tone]}`}
        >
          <Icon
            name={metric.icon}
            size={22}
            color={TONE_ICON_COLOR[metric.tone]}
          />
        </div>
      </div>
      <p className={`mt-3 text-sm font-medium ${TONE_HINT[metric.tone]}`}>
        {loading ? "…" : metric.hint}
      </p>
    </>
  );

  const className = `rounded-2xl border border-border-light border-l-4 bg-surface p-5 shadow-card transition-smooth ${TONE_EDGE[metric.tone]}`;

  if (metric.href) {
    return (
      <Link
        href={metric.href}
        className={`${className} block hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
      >
        {body}
      </Link>
    );
  }

  return <div className={className}>{body}</div>;
}

export default function MetricsStrip({
  metrics,
  loading,
}: {
  metrics: DashboardMetric[];
  loading: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => (
        <MetricCard key={metric.id} metric={metric} loading={loading} />
      ))}
    </div>
  );
}
