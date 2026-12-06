"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Icon from "@/components/icon";
import Button from "@/components/ui/button";
import Select from "@/components/ui/select";
import DocumentUpload from "@/app/[locale]/compliance/components/document-upload";
import type { UpsertStoredDocumentInput } from "@/lib/documents";

const fieldClass =
  "w-full rounded-lg border border-border-medium bg-surface px-3 py-2 text-sm text-text-primary focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary";

function UploadDocumentModal({
  condominiums,
  defaultCondominiumId,
  onClose,
  onSave,
}: {
  condominiums: { id: string; name: string }[];
  defaultCondominiumId?: string;
  onClose: () => void;
  onSave: (input: UpsertStoredDocumentInput) => Promise<boolean>;
}) {
  const t = useTranslations("documents");
  const [condominiumId, setCondominiumId] = useState(
    defaultCondominiumId || condominiums[0]?.id || "",
  );
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [file, setFile] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<"portal" | "manager">("portal");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!condominiumId || !title.trim() || !file) {
      setError(t("upload.validation"));
      return;
    }
    setSaving(true);
    setError(null);
    const ok = await onSave({
      condominiumId,
      kind: "general",
      title: title.trim(),
      date,
      file,
      source: "documents",
      sourceId: null,
      visibility,
    });
    setSaving(false);
    if (!ok) {
      setError(t("upload.failed"));
      return;
    }
    onClose();
  };

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-1030 flex items-center justify-center bg-black/50 p-4"
      onClick={handleBackdropClick}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-hidden rounded-lg bg-surface shadow-modal">
        <div className="flex items-center justify-between border-b border-border-light p-6">
          <h2 className="text-xl font-semibold text-text-primary">
            {t("upload.title")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-text-secondary transition-smooth hover:bg-secondary-50 hover:text-text-primary"
          >
            <Icon name="X" size={20} />
          </button>
        </div>

        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          className="max-h-[calc(90vh-140px)] space-y-4 overflow-y-auto p-6"
        >
          <div>
            <label className="mb-1 block text-sm font-medium text-text-primary">
              {t("upload.condominium")}
            </label>
            <Select
              value={condominiumId}
              onChange={(event) => setCondominiumId(event.target.value)}
            >
              {condominiums.map((condo) => (
                <option key={condo.id} value={condo.id}>
                  {condo.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-text-primary">
              {t("upload.docTitle")}
            </label>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className={fieldClass}
              placeholder={t("upload.docTitlePlaceholder")}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-text-primary">
              {t("upload.date")}
            </label>
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={fieldClass}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-text-primary">
              {t("upload.visibility")}
            </label>
            <Select
              value={visibility}
              onChange={(event) =>
                setVisibility(event.target.value as "portal" | "manager")
              }
            >
              <option value="portal">{t("upload.visibilityPortal")}</option>
              <option value="manager">{t("upload.visibilityManager")}</option>
            </Select>
            <p className="mt-1 text-xs text-text-secondary">
              {t("upload.visibilityHint")}
            </p>
          </div>

          <DocumentUpload
            label={t("modal.fileLabel")}
            value={file}
            onChange={setFile}
          />

          {error && (
            <p className="text-sm text-error">{error}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t("modal.cancel")}
            </Button>
            <Button type="submit" disabled={saving}>
              {t("modal.save")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default UploadDocumentModal;
