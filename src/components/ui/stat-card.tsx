import type { ReactNode } from "react";

type Props = {
  label: string;
  value: ReactNode;
  /** Colours the value, e.g. red for money owed. */
  tone?: "default" | "error" | "success" | "warning";
  /** `card` is a bordered KPI; `muted` is a quiet tile for use inside a card. */
  variant?: "card" | "muted";
};

const VALUE_TONE: Record<NonNullable<Props["tone"]>, string> = {
  default: "text-text-primary",
  error: "text-error",
  success: "text-success",
  warning: "text-warning",
};

/**
 * One label with one number. Render inside a `<dl>` (it outputs a
 * `<div><dt/><dd/></div>` pair) so screen readers get the term/value link.
 */
export default function StatCard({
  label,
  value,
  tone = "default",
  variant = "card",
}: Props) {
  const box =
    variant === "card"
      ? "rounded-lg border border-border-light bg-surface px-5 py-4"
      : "rounded-lg bg-secondary-50 px-4 py-3";
  const valueSize = variant === "card" ? "text-2xl" : "text-lg";

  return (
    <div className={box}>
      <dt
        className={`text-text-secondary ${variant === "card" ? "text-sm" : "text-xs"}`}
      >
        {label}
      </dt>
      <dd
        className={`mt-1 font-semibold tabular-nums ${valueSize} ${VALUE_TONE[tone]}`}
      >
        {value}
      </dd>
    </div>
  );
}
