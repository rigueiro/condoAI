"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import Button from "@/components/ui/button";
import Select from "@/components/ui/select";
import { ApiError, apiFetch } from "@/lib/api/client";
import type { PortalMembershipView, PortalRequest } from "@/lib/memberships";
import {
  availableRequestCatalogFor,
  canRoleSubmitRequestType,
} from "@/lib/requests/catalog";
import {
  BOOKABLE_FACILITIES,
  isResidentRequestType,
  type BookableFacility,
  type ResidentRequestType,
} from "@/lib/requests/types";

type Props = {
  membership: PortalMembershipView;
  initialType?: ResidentRequestType | null;
  onClose: () => void;
  onCreated: (request: PortalRequest) => void;
};

function dateLabelKey(type: ResidentRequestType): string {
  if (type === "sale-statement") return "deedDate";
  if (type === "move-in-out") return "moveDate";
  if (type === "unit-works") return "worksStart";
  return "fieldDate";
}

export default function PortalSubmitRequestForm({
  membership,
  initialType = null,
  onClose,
  onCreated,
}: Props) {
  const t = useTranslations("portal.requests");
  const catalog = availableRequestCatalogFor(membership.role);
  const defaultType =
    initialType && canRoleSubmitRequestType(membership.role, initialType)
      ? initialType
      : (catalog[0]?.type ?? "general");

  const [type, setType] = useState<ResidentRequestType>(defaultType);
  const [unit, setUnit] = useState(membership.unitLabels[0] ?? "");
  const [subject, setSubject] = useState("");
  const [notes, setNotes] = useState("");
  const [facility, setFacility] = useState<BookableFacility | "">(
    "sports-court",
  );
  const [requestedDate, setRequestedDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [timeSlot, setTimeSlot] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const needsSubject = type === "access-credentials" || type === "general";
  const needsNotes = type === "unit-works" || type === "general";
  const needsDate =
    type === "facility-booking" ||
    type === "unit-works" ||
    type === "move-in-out";
  const showsDate = needsDate || type === "sale-statement";
  const needsFacility = type === "facility-booking";
  const needsTimeSlot = type === "facility-booking" || type === "move-in-out";
  const needsEndDate = type === "unit-works";

  const inputClass = (hasError: boolean) =>
    `w-full rounded-lg border px-4 py-2 text-sm text-text-primary focus:border-primary focus:ring-2 focus:ring-primary-100 ${
      hasError ? "border-error" : "border-border-light"
    }`;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (needsSubject && !subject.trim()) {
      nextErrors.subject = t("subjectRequired");
    }
    if (needsNotes && !notes.trim()) {
      nextErrors.notes = t("notesRequired");
    }
    if (needsFacility && !facility) {
      nextErrors.facility = t("facilityRequired");
    }
    if (needsDate && !requestedDate) {
      nextErrors.requestedDate = t("dateRequired");
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    setSubmitError(null);
    try {
      const result = await apiFetch<{ request: PortalRequest }>(
        "/api/portal/requests",
        {
          method: "POST",
          body: JSON.stringify({
            condominiumId: membership.condominiumId,
            type,
            unit: unit.trim() || null,
            subject: subject.trim(),
            notes: notes.trim(),
            facility: needsFacility ? facility || null : null,
            requestedDate: requestedDate || null,
            endDate: needsEndDate ? endDate || null : null,
            timeSlot: needsTimeSlot ? timeSlot.trim() || null : null,
          }),
        },
      );
      onCreated(result.request);
    } catch (err) {
      const code = err instanceof ApiError ? err.message : "";
      setSubmitError(
        code === "bookingConflict" ? t("bookingConflict") : t("submitFailed"),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="mb-6 space-y-4 rounded-xl border border-border-light bg-surface p-5 shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-base font-semibold text-text-primary">
          {t("submitTitle")}
        </h2>
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          {t("cancel")}
        </Button>
      </div>

      <label className="block text-sm">
        <span className="mb-1 block font-medium text-text-primary">
          {t("fieldType")}
        </span>
        <Select
          value={type}
          onChange={(e) => {
            const next = e.target.value;
            if (isResidentRequestType(next)) setType(next);
          }}
        >
          {catalog.map((entry) => (
            <option key={entry.type} value={entry.type}>
              {t(`types.${entry.type}`)}
            </option>
          ))}
        </Select>
        <span className="mt-1 block text-xs text-text-secondary">
          {t(`typeHints.${type}`)}
        </span>
      </label>

      {membership.unitLabels.length > 0 && (
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-text-primary">
            {t("fieldUnit")}
          </span>
          <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
            {membership.unitLabels.map((label) => (
              <option key={label} value={label}>
                {label}
              </option>
            ))}
          </Select>
        </label>
      )}

      {needsFacility && (
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-text-primary">
            {t("fieldFacility")}
          </span>
          <Select
            value={facility}
            onChange={(e) =>
              setFacility(e.target.value as BookableFacility | "")
            }
            aria-invalid={Boolean(errors.facility)}
          >
            {BOOKABLE_FACILITIES.map((item) => (
              <option key={item} value={item}>
                {t(`facilities.${item}`)}
              </option>
            ))}
          </Select>
          {errors.facility && (
            <span className="mt-1 block text-xs text-error">
              {errors.facility}
            </span>
          )}
        </label>
      )}

      {needsSubject && (
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-text-primary">
            {t("fieldSubject")}
          </span>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t("subjectPlaceholder")}
            className={inputClass(Boolean(errors.subject))}
            aria-invalid={Boolean(errors.subject)}
          />
          {errors.subject && (
            <span className="mt-1 block text-xs text-error">
              {errors.subject}
            </span>
          )}
        </label>
      )}

      {showsDate && (
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-text-primary">
            {t(dateLabelKey(type))}
          </span>
          <input
            type="date"
            value={requestedDate}
            onChange={(e) => setRequestedDate(e.target.value)}
            className={inputClass(Boolean(errors.requestedDate))}
            aria-invalid={Boolean(errors.requestedDate)}
          />
          {errors.requestedDate && (
            <span className="mt-1 block text-xs text-error">
              {errors.requestedDate}
            </span>
          )}
        </label>
      )}

      {needsEndDate && (
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-text-primary">
            {t("fieldEndDate")}
          </span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={inputClass(false)}
          />
        </label>
      )}

      {needsTimeSlot && (
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-text-primary">
            {t("fieldTimeSlot")}
          </span>
          <input
            type="text"
            value={timeSlot}
            onChange={(e) => setTimeSlot(e.target.value)}
            placeholder={t("timeSlotPlaceholder")}
            className={inputClass(false)}
          />
        </label>
      )}

      <label className="block text-sm">
        <span className="mb-1 block font-medium text-text-primary">
          {t("fieldNotes")}
        </span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder={t("notesPlaceholder")}
          className={inputClass(Boolean(errors.notes))}
          aria-invalid={Boolean(errors.notes)}
        />
        {errors.notes && (
          <span className="mt-1 block text-xs text-error">{errors.notes}</span>
        )}
      </label>

      {submitError && <p className="text-sm text-error">{submitError}</p>}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" iconName="Send" loading={saving} disabled={saving}>
          {saving ? t("submitting") : t("submit")}
        </Button>
      </div>
    </form>
  );
}
