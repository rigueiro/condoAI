"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Button from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatIsoDate } from "@/lib/collections/dates";
import type { CondoHandoffOffer } from "@/lib/handoff";
import { useRouter } from "@/i18n/navigation";

type Props = {
  onBanner: (type: "success" | "error", message: string) => void;
};

export default function PendingHandoffsSection({ onBanner }: Props) {
  const t = useTranslations("account.handoff");
  const locale = useLocale();
  const router = useRouter();
  const [offers, setOffers] = useState<CondoHandoffOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const data = await apiFetch<{ offers: CondoHandoffOffer[] }>(
      "/api/condominiums/handoff/pending",
    );
    setOffers(data.offers);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await refresh();
      } catch {
        if (!cancelled) setOffers([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const accept = async (offer: CondoHandoffOffer) => {
    if (!window.confirm(t("acceptConfirm", { name: offer.condominiumName }))) {
      return;
    }
    setBusyId(offer.id);
    try {
      await apiFetch("/api/condominiums/handoff/accept", {
        method: "POST",
        body: JSON.stringify({
          handoffId: offer.id,
          confirmTransfer: true,
        }),
      });
      onBanner("success", t("accepted"));
      await refresh();
      router.push(
        `/properties-management/${encodeURIComponent(offer.condominiumId)}`,
      );
    } catch (err) {
      const code = err instanceof ApiError ? err.message : "";
      onBanner(
        "error",
        code === "handoffExpired" ||
          code === "handoffNotFound" ||
          code === "forbidden" ||
          code === "condominiumIdTaken"
          ? t(`errors.${code}`)
          : t("errors.requestFailed"),
      );
    } finally {
      setBusyId(null);
    }
  };

  const decline = async (offer: CondoHandoffOffer) => {
    if (!window.confirm(t("declineConfirm", { name: offer.condominiumName }))) {
      return;
    }
    setBusyId(offer.id);
    try {
      await apiFetch("/api/condominiums/handoff/decline", {
        method: "POST",
        body: JSON.stringify({ handoffId: offer.id }),
      });
      onBanner("success", t("declined"));
      await refresh();
    } catch {
      onBanner("error", t("errors.requestFailed"));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <p className="text-sm text-text-secondary">{t("loading")}</p>
    );
  }

  if (offers.length === 0) {
    return (
      <p className="text-sm text-text-secondary">{t("empty")}</p>
    );
  }

  return (
    <ul className="divide-y divide-border-light rounded-lg border border-border-light">
      {offers.map((offer) => (
        <li
          key={offer.id}
          className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="text-sm font-medium text-text-primary">
              {offer.condominiumName}
            </p>
            <p className="mt-1 text-xs text-text-secondary">
              {t("fromHost", { email: offer.sourceHostEmail })}
            </p>
            <p className="mt-1 text-xs text-text-secondary">
              {t("meta", {
                months: offer.transitionMonths,
                expires: formatIsoDate(offer.expiresAt.slice(0, 10), locale),
              })}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={Boolean(busyId)}
              loading={busyId === offer.id}
              onClick={() => void decline(offer)}
            >
              {t("decline")}
            </Button>
            <Button
              size="sm"
              disabled={Boolean(busyId)}
              loading={busyId === offer.id}
              onClick={() => void accept(offer)}
            >
              {t("accept")}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
