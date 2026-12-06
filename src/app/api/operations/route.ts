import type { Equipment, MaintenanceContract, Vendor } from "@/types";
import {
  deleteContract,
  deleteEquipment,
  deleteVendor,
  getOperations,
  markContractRenewed,
  putContract,
  putEquipment,
  putVendor,
} from "@/lib/server/operations";
import { syncOperationsContractDocument } from "@/lib/server/documents";
import { requireManagerAccess } from "@/lib/server/manager-access";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";

function hasCondoEntity<T extends { id?: string; condominiumId?: string }>(
  entity: T | undefined,
): entity is T & { id: string; condominiumId: string } {
  return Boolean(entity?.id && entity.condominiumId);
}

export const GET = apiRoute(async function GET() {
  try {
    const { workspaceEmail } = await requireManagerAccess("readOperations");
    return jsonOk({ state: getOperations(workspaceEmail) });
  } catch (err) {
    return handleRouteError(err);
  }
})

export const PATCH = apiRoute(async function PATCH(request: Request) {
  try {
    const { workspaceEmail } = await requireManagerAccess("writeOperations");
    const body = (await request.json()) as {
      action?: string;
      vendor?: Vendor;
      contract?: MaintenanceContract;
      equipment?: Equipment;
      id?: string;
    };

    switch (body.action) {
      case "upsertVendor":
        return hasCondoEntity(body.vendor)
          ? jsonOk({ state: putVendor(workspaceEmail, body.vendor) })
          : jsonError("badRequest");
      case "removeVendor":
        return body.id
          ? jsonOk({ state: deleteVendor(workspaceEmail, body.id) })
          : jsonError("badRequest");
      case "upsertContract": {
        if (!hasCondoEntity(body.contract) || !body.contract.vendorId) {
          return jsonError("badRequest");
        }
        const state = putContract(workspaceEmail, body.contract);
        syncOperationsContractDocument(workspaceEmail, body.contract);
        return jsonOk({ state });
      }
      case "removeContract":
        return body.id
          ? jsonOk({ state: deleteContract(workspaceEmail, body.id) })
          : jsonError("badRequest");
      case "renewContract":
        return body.id
          ? jsonOk({ state: markContractRenewed(workspaceEmail, body.id) })
          : jsonError("badRequest");
      case "upsertEquipment":
        return hasCondoEntity(body.equipment)
          ? jsonOk({ state: putEquipment(workspaceEmail, body.equipment) })
          : jsonError("badRequest");
      case "removeEquipment":
        return body.id
          ? jsonOk({ state: deleteEquipment(workspaceEmail, body.id) })
          : jsonError("badRequest");
      default:
        return jsonError("badRequest");
    }
  } catch (err) {
    return handleRouteError(err);
  }
})
