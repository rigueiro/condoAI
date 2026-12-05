import type { ResidentRequestStatus } from "@/lib/requests/types";
import { isResidentRequestStatus } from "@/lib/requests/types";
import {
  getRequests,
  setRequestStatus,
} from "@/lib/server/requests";
import { requireManagerAccess } from "@/lib/server/manager-access";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";
import type { ManagerAction } from "@/lib/team/permissions";

const PATCH_PERMISSION: Record<string, ManagerAction> = {
  updateStatus: "writeRequests",
};

export const GET = apiRoute(async function GET() {
  try {
    const { workspaceEmail } = await requireManagerAccess("readRequests");
    return jsonOk({ state: getRequests(workspaceEmail) });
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
      status?: ResidentRequestStatus;
      responseNote?: string | null;
    };

    const permission = body.action ? PATCH_PERMISSION[body.action] : undefined;
    if (!permission || !ctx.can(permission)) {
      throw new Error("forbidden");
    }

    if (body.action === "updateStatus") {
      if (!body.id || !isResidentRequestStatus(body.status)) {
        return jsonError("badRequest");
      }
      const state = setRequestStatus(
        ctx.workspaceEmail,
        body.id,
        body.status,
        body.responseNote,
      );
      return jsonOk({ state });
    }

    return jsonError("badRequest");
  } catch (err) {
    return handleRouteError(err);
  }
});
