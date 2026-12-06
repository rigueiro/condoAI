"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Icon from "@/components/icon";
import Button from "@/components/ui/button";
import Select from "@/components/ui/select";
import DocumentUpload from "@/app/[locale]/compliance/components/document-upload";
import {
  defaultVisibilityForAttach,
  type ManagerDocument,
  type UpsertStoredDocumentInput,
} from "@/lib/documents";

function AttachDocumentModal({
  document: doc,
  condominiumName,
  onClose,
  onSave,
}: {
  document: ManagerDocument;
  condominiumName: string;
  onClose: () => void;
  onSave: (input: UpsertStoredDocumentInput) => Promise<boolean>;
}) {
  const t = useTranslations("documents");
  const [file, setFile] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<"portal" | "manager">(
    doc.visibility ?? defaultVisibilityForAttach(doc.kind),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) {
      setError(t("attach.validation"));
      return;
    }
    setSaving(true);
    setError(null);
    const ok = await onSave({
      id: doc.persisted ? doc.id : undefined,
      condominiumId: doc.condominiumId,
      kind: doc.kind,
      title: doc.title,
      subtitle: doc.subtitle,
      date: doc.date,
      file,
      textOnly: false,
      source: doc.source,
      sourceId: doc.sourceId,
      visibility,
    });
    setSaving(false);
    if (!ok) {
      setError(t("attach.failed"));
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-1030 flex items-center justify-center bg-black/50 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-hidden rounded-lg bg-surface shadow-modal">
        <div className="flex items-center justify-between border-b border-border-light p-6">
          <div>
            <h2 className="text-xl font-semibold text-text-primary">
              {t("attach.title")}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {condominiumName} · {t(`kinds.${doc.kind}`)}
            </p>
          </div>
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
          <p className="text-sm text-text-primary">{doc.title}</p>
          <p className="text-xs text-text-secondary">{t("attach.hint")}</p>

          <DocumentUpload
            label={t("modal.fileLabel")}
            value={file}
            onChange={setFile}
          />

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

          {error && <p className="text-sm text-error">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t("modal.cancel")}
            </Button>
            <Button type="submit" loading={saving}>
              {t("modal.save")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AttachDocumentModal;
