"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { ApiError, apiFetch } from "@/lib/api/client";
import {
  DEFAULT_TRANSITION_MONTHS,
  MAX_TRANSITION_MONTHS,
  MIN_TRANSITION_MONTHS,
  type CondoHandoffOffer,
} from "@/lib/handoff";

type Props = {
  condominiumId: string;
  condominiumName: string;
  open: boolean;
  onClose: () => void;
  onOffered: (offer: CondoHandoffOffer) => void;
};

const ERROR_CODES = new Set([
  "cannotHandoffToSelf",
  "targetHostNotFound",
  "handoffPending",
  "condominiumNotFound",
  "forbidden",
]);

export default function HandoffOfferModal({
  condominiumId,
  condominiumName,
  open,
  onClose,
  onOffered,
}: Props) {
  const t = useTranslations("propertiesManagement.handoff");
  const [email, setEmail] = useState("");
  const [months, setMonths] = useState(String(DEFAULT_TRANSITION_MONTHS));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@")) {
      setError(t("errors.emailInvalid"));
      return;
    }
    if (!confirm) {
      setError(t("errors.confirmRequired"));
      return;
    }
    setBusy(true);
    try {
      const result = await apiFetch<{ offer: CondoHandoffOffer }>(
        `/api/condominiums/${encodeURIComponent(condominiumId)}/handoff`,
        {
          method: "POST",
          body: JSON.stringify({
            targetHostEmail: trimmed,
            transitionMonths: Number(months) || DEFAULT_TRANSITION_MONTHS,
            confirmTransfer: true,
          }),
        },
      );
      onOffered(result.offer);
      setEmail("");
      setMonths(String(DEFAULT_TRANSITION_MONTHS));
      setConfirm(false);
      onClose();
    } catch (err) {
      const code = err instanceof ApiError ? err.message : "";
      setError(
        ERROR_CODES.has(code) ? t(`errors.${code}`) : t("errors.requestFailed"),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="handoff-offer-title"
    >
      <form
        onSubmit={(e) => void submit(e)}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border-light bg-surface p-6 shadow-lg"
      >
        <h2
          id="handoff-offer-title"
          className="text-lg font-semibold text-text-primary"
        >
          {t("offerTitle")}
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          {t("offerSubtitle", { name: condominiumName })}
        </p>

        <label className="mt-5 block text-sm">
          <span className="mb-1 block text-text-secondary">
            {t("targetEmail")}
          </span>
          <Input
            type="email"
            autoComplete="email"
            value={email}
            placeholder={t("targetEmailPlaceholder")}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              setEmail(e.target.value)
            }
          />
        </label>

        <label className="mt-4 block text-sm">
          <span className="mb-1 block text-text-secondary">
            {t("transitionMonths")}
          </span>
          <Input
            type="number"
            min={MIN_TRANSITION_MONTHS}
            max={MAX_TRANSITION_MONTHS}
            value={months}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              setMonths(e.target.value)
            }
          />
          <span className="mt-1 block text-xs text-text-secondary">
            {t("transitionMonthsHint", {
              min: MIN_TRANSITION_MONTHS,
              max: MAX_TRANSITION_MONTHS,
            })}
          </span>
        </label>

        <label className="mt-4 flex items-start gap-2 text-sm text-text-secondary">
          <input
            type="checkbox"
            className="mt-1"
            checked={confirm}
            onChange={(e) => setConfirm(e.target.checked)}
          />
          <span>{t("confirmLabel")}</span>
        </label>

        {error ? <p className="mt-3 text-sm text-error">{error}</p> : null}

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={onClose}
          >
            {t("cancel")}
          </Button>
          <Button type="submit" loading={busy} disabled={busy}>
            {t("sendOffer")}
          </Button>
        </div>
      </form>
    </div>
  );
}
