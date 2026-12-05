import type { QuotaPayment } from "@/types";
import type { ContactAttempt } from "@/lib/collections/types";
import type { BankCsvColumnMapState } from "@/lib/collections/types";
import {
  createQuota,
  getCollections,
  issueOrdinaryQuotas,
  markCollectionsDigestSent,
  recordContactAttempts,
  saveBankCsvColumnMap,
  setQuotasDisputed,
} from "@/lib/server/collections";
import { requireManagerAccess } from "@/lib/server/manager-access";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";

export const GET = apiRoute(async function GET() {
  try {
    const { workspaceEmail } = await requireManagerAccess("readCollections");
    const state = getCollections(workspaceEmail);
    return jsonOk({ quotas: state.quotas, details: state.details, state });
  } catch (err) {
    return handleRouteError(err);
  }
})

export const POST = apiRoute(async function POST(request: Request) {
  try {
    const { workspaceEmail } = await requireManagerAccess("writeCollections");
    const body = (await request.json()) as {
      quota?: Omit<QuotaPayment, "id"> & { id?: string };
    };
    if (!body.quota?.ownerId || body.quota.amount == null) {
      return jsonError("badRequest");
    }
    const state = createQuota(workspaceEmail, {
      monthYear: body.quota.monthYear,
      amount: body.quota.amount,
      status: body.quota.status ?? "pending",
      paymentDate: body.quota.paymentDate ?? null,
      ownerId: body.quota.ownerId,
      id: body.quota.id,
      disputed: body.quota.disputed,
    });
    return jsonOk({ state, quotas: state.quotas }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
})

export const PATCH = apiRoute(async function PATCH(request: Request) {
  try {
    const { workspaceEmail } = await requireManagerAccess("writeCollections");
    const body = (await request.json()) as {
      action?: string;
      condominiumId?: string;
      monthYear?: string;
      quotaIds?: string[];
      disputed?: boolean;
      attempts?: ContactAttempt[];
      bankCsvColumnMap?: BankCsvColumnMapState | null;
    };

    if (body.action === "setDisputed") {
      if (!Array.isArray(body.quotaIds) || typeof body.disputed !== "boolean") {
        return jsonError("badRequest");
      }
      const state = setQuotasDisputed(
        workspaceEmail,
        body.quotaIds,
        body.disputed,
      );
      return jsonOk({ state, quotas: state.quotas });
    }

    if (body.action === "recordContacts") {
      if (!Array.isArray(body.attempts) || body.attempts.length === 0) {
        return jsonError("badRequest");
      }
      const state = recordContactAttempts(workspaceEmail, body.attempts);
      return jsonOk({ state, quotas: state.quotas });
    }

    if (body.action === "markDigestSent") {
      const state = markCollectionsDigestSent(workspaceEmail);
      return jsonOk({ state, quotas: state.quotas });
    }

    if (body.action === "saveBankCsvMap") {
      const map = body.bankCsvColumnMap;
      if (
        map != null &&
        (typeof map.date !== "number" ||
          typeof map.amount !== "number" ||
          typeof map.description !== "number")
      ) {
        return jsonError("badRequest");
      }
      const state = saveBankCsvColumnMap(workspaceEmail, map ?? null);
      return jsonOk({ state, quotas: state.quotas });
    }

    if (body.action !== "issueOrdinary" || !body.condominiumId || !body.monthYear) {
      return jsonError("badRequest");
    }
    const { state, result } = issueOrdinaryQuotas(workspaceEmail, {
      condominiumId: body.condominiumId,
      monthYear: body.monthYear,
    });
    return jsonOk({ state, quotas: state.quotas, result });
  } catch (err) {
    return handleRouteError(err);
  }
})
