import {
  deleteDocument,
  getDocumentsState,
  listManagerDocuments,
  upsertDocument,
} from "@/lib/server/documents";
import { requireManagerAccess } from "@/lib/server/manager-access";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";
import type { ManagerAction } from "@/lib/team/permissions";
import {
  isDocumentVisibility,
  isManagerDocumentKind,
  type DocumentSource,
  type DocumentVisibility,
  type ManagerDocumentKind,
} from "@/lib/documents/types";

const PATCH_PERMISSION: Record<string, ManagerAction> = {
  upsert: "writeDocuments",
  delete: "writeDocuments",
};

export const GET = apiRoute(async function GET(request: Request) {
  try {
    const { workspaceEmail } = await requireManagerAccess("readDocuments");
    const url = new URL(request.url);
    const condominiumId = url.searchParams.get("condominiumId");
    return jsonOk({
      state: getDocumentsState(workspaceEmail),
      documents: listManagerDocuments(
        workspaceEmail,
        condominiumId || null,
      ),
    });
  } catch (err) {
    return handleRouteError(err);
  }
});

export const PATCH = apiRoute(async function PATCH(request: Request) {
  try {
    const ctx = await requireManagerAccess();
    const body = (await request.json()) as {
      action?: string;
      id?: string;
      condominiumId?: string;
      kind?: string;
      title?: string;
      subtitle?: string | null;
      date?: string | null;
      file?: string | null;
      textOnly?: boolean;
      source?: DocumentSource;
      sourceId?: string | null;
      visibility?: string;
    };

    const permission = body.action ? PATCH_PERMISSION[body.action] : undefined;
    if (!permission || !ctx.can(permission)) {
      throw new Error("forbidden");
    }

    if (body.action === "upsert") {
      if (
        !body.condominiumId ||
        !body.title?.trim() ||
        !body.kind ||
        !isManagerDocumentKind(body.kind)
      ) {
        return jsonError("badRequest");
      }
      if (
        body.source === "compliance" &&
        (body.kind === "certificate" || body.kind === "insurance") &&
        !ctx.can("writeCompliance")
      ) {
        throw new Error("forbidden");
      }
      if (
        body.source === "operations" &&
        body.kind === "maintenance-contract" &&
        !ctx.can("writeOperations")
      ) {
        throw new Error("forbidden");
      }
      if (
        body.source === "finance" &&
        body.kind === "invoice" &&
        !ctx.can("writeFinance")
      ) {
        throw new Error("forbidden");
      }
      if (
        body.source === "assemblies" &&
        body.kind === "assembly-minutes" &&
        !ctx.can("writeAssemblies")
      ) {
        throw new Error("forbidden");
      }
      if (
        body.source === "works" &&
        body.kind === "works-quote" &&
        !ctx.can("writeOperations")
      ) {
        throw new Error("forbidden");
      }
      const visibility: DocumentVisibility | undefined =
        body.visibility && isDocumentVisibility(body.visibility)
          ? body.visibility
          : undefined;
      const state = upsertDocument(ctx.workspaceEmail, {
        id: body.id,
        condominiumId: body.condominiumId,
        kind: body.kind as ManagerDocumentKind,
        title: body.title,
        subtitle: body.subtitle,
        date: body.date,
        file: body.file,
        textOnly: body.textOnly,
        source: body.source ?? "documents",
        sourceId: body.sourceId ?? null,
        visibility: visibility ?? (body.kind === "general" ? "portal" : "manager"),
      });
      return jsonOk({
        state,
        documents: listManagerDocuments(ctx.workspaceEmail),
      });
    }

    if (body.action === "delete") {
      if (!body.id) return jsonError("badRequest");
      const state = deleteDocument(ctx.workspaceEmail, body.id);
      return jsonOk({
        state,
        documents: listManagerDocuments(ctx.workspaceEmail),
      });
    }

    return jsonError("badRequest");
  } catch (err) {
    return handleRouteError(err);
  }
});
