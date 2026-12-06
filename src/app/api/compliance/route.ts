import type { Certificate, InsurancePolicy, LegalProcess } from "@/types";
import {
  deleteCertificate,
  deletePolicy,
  getCompliance,
  markCertificateRenewed,
  markComplianceDigestSent,
  markPolicyRenewed,
  putCertificate,
  putPolicy,
} from "@/lib/server/compliance";
import {
  syncComplianceCertificateDocument,
  syncComplianceInsuranceDocument,
} from "@/lib/server/documents";
import {
  listLegalProcesses,
  openLegalProcess,
  updateLegalProcess,
} from "@/lib/server/legal-processes";
import { requireManagerAccess } from "@/lib/server/manager-access";
import type { ManagerAction } from "@/lib/team/permissions";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";

function hasCondoEntity<T extends { id?: string; condominiumId?: string }>(
  entity: T | undefined,
): entity is T & { id: string; condominiumId: string } {
  return Boolean(entity?.id && entity.condominiumId);
}

const PATCH_PERMISSION: Record<string, ManagerAction> = {
  upsertPolicy: "writeCompliance",
  removePolicy: "writeCompliance",
  renewPolicy: "writeCompliance",
  upsertCertificate: "writeCompliance",
  removeCertificate: "writeCompliance",
  renewCertificate: "writeCompliance",
  markDigestSent: "writeCompliance",
  openLegalProcess: "manageLegal",
  updateLegalProcess: "manageLegal",
};

export const GET = apiRoute(async function GET() {
  try {
    const ctx = await requireManagerAccess("readCompliance");
    return jsonOk({
      state: getCompliance(ctx.workspaceEmail),
      legalProcesses: listLegalProcesses(ctx.workspaceEmail),
      canManageLegal: ctx.can("manageLegal"),
    });
  } catch (err) {
    return handleRouteError(err);
  }
})

export const PATCH = apiRoute(async function PATCH(request: Request) {
  try {
    const ctx = await requireManagerAccess();
    const body = (await request.json()) as {
      action?: string;
      policy?: InsurancePolicy;
      certificate?: Certificate;
      id?: string;
      ownerId?: string;
      condominiumId?: string;
      certificateId?: string | null;
      description?: string;
      documents?: string[];
      status?: LegalProcess["status"];
    };

    const permission = body.action ? PATCH_PERMISSION[body.action] : undefined;
    if (!permission || !ctx.can(permission)) {
      throw new Error("forbidden");
    }

    const { workspaceEmail } = ctx;

    switch (body.action) {
      case "upsertPolicy": {
        if (!hasCondoEntity(body.policy)) return jsonError("badRequest");
        const state = putPolicy(workspaceEmail, body.policy);
        syncComplianceInsuranceDocument(workspaceEmail, body.policy);
        return jsonOk({ state });
      }
      case "removePolicy":
        return body.id
          ? jsonOk({ state: deletePolicy(workspaceEmail, body.id) })
          : jsonError("badRequest");
      case "renewPolicy":
        return body.id
          ? jsonOk({ state: markPolicyRenewed(workspaceEmail, body.id) })
          : jsonError("badRequest");
      case "upsertCertificate": {
        if (!hasCondoEntity(body.certificate)) return jsonError("badRequest");
        const state = putCertificate(workspaceEmail, body.certificate);
        syncComplianceCertificateDocument(workspaceEmail, body.certificate);
        return jsonOk({ state });
      }
      case "removeCertificate":
        return body.id
          ? jsonOk({ state: deleteCertificate(workspaceEmail, body.id) })
          : jsonError("badRequest");
      case "renewCertificate":
        return body.id
          ? jsonOk({ state: markCertificateRenewed(workspaceEmail, body.id) })
          : jsonError("badRequest");
      case "markDigestSent":
        return jsonOk({ state: markComplianceDigestSent(workspaceEmail) });
      case "openLegalProcess":
        return body.ownerId
          ? jsonOk({
              process: openLegalProcess(workspaceEmail, {
                ownerId: body.ownerId,
                condominiumId: body.condominiumId,
                certificateId: body.certificateId,
                description: body.description,
                documents: body.documents,
              }),
            })
          : jsonError("badRequest");
      case "updateLegalProcess":
        return body.id
          ? jsonOk({
              process: updateLegalProcess(workspaceEmail, body.id, {
                description: body.description,
                status: body.status,
                documents: body.documents,
              }),
            })
          : jsonError("badRequest");
      default:
        return jsonError("badRequest");
    }
  } catch (err) {
    return handleRouteError(err);
  }
})
