import type { ReactNode } from "react";

export type StatusTone =
  | "success"
  | "warning"
  | "error"
  | "primary"
  | "neutral";

/** 100-level tint + status text so priority chips stay readable on white cards. */
const TONE_CLASS: Record<StatusTone, string> = {
  success: "bg-success-100 text-success",
  warning: "bg-warning-100 text-warning",
  error: "bg-error-100 text-error",
  primary: "bg-primary-100 text-primary",
  neutral: "bg-secondary-100 text-secondary-700",
};

type Props = {
  tone?: StatusTone;
  children: ReactNode;
  className?: string;
};

/** Small pill for a status or category. Colour is never the only signal: pass a text label. */
export default function StatusBadge({
  tone = "neutral",
  children,
  className = "",
}: Props) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE_CLASS[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
