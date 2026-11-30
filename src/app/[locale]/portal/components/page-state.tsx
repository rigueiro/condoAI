"use client";

import { useTranslations } from "next-intl";

type Props = {
  /** `loading` and `error` use shared copy; `empty` needs a message. */
  kind: "loading" | "error" | "empty";
  message?: string;
};

/** One consistent loading / error / empty block for every portal page. */
export default function PageState({ kind, message }: Props) {
  const t = useTranslations("portal");

  if (kind === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-lg border border-border-light bg-surface px-6 py-10 text-center text-sm text-text-secondary"
      >
        {t("loading")}
      </div>
    );
  }

  if (kind === "error") {
    return (
      <div
        role="alert"
        className="rounded-lg border border-error-100 bg-error-50 px-6 py-10 text-center text-sm text-error"
      >
        {message ?? t("loadError")}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border-light bg-surface px-6 py-10 text-center text-sm text-text-secondary">
      {message}
    </div>
  );
}
