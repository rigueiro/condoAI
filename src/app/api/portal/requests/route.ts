import { requireSessionEmail } from "@/lib/server/session";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";
import {
  portalCancelRequest,
  portalCreateRequest,
  portalRequests,
} from "@/lib/server/memberships";
import { apiRoute } from "@/lib/server/api-route";

function condoIdFromRequest(request: Request): string | null {
  return new URL(request.url).searchParams.get("condominiumId");
}

export const GET = apiRoute(async function GET(request: Request) {
  try {
    const email = await requireSessionEmail();
    const condominiumId = condoIdFromRequest(request);
    if (!condominiumId) return jsonError("badRequest");
    return jsonOk(portalRequests(email, condominiumId));
  } catch (err) {
    return handleRouteError(err);
  }
});

export const POST = apiRoute(async function POST(request: Request) {
  try {
    const email = await requireSessionEmail();
    const body = (await request.json()) as {
      condominiumId?: string;
      type?: unknown;
      unit?: unknown;
      subject?: unknown;
      notes?: unknown;
      facility?: unknown;
      requestedDate?: unknown;
      endDate?: unknown;
      timeSlot?: unknown;
    };
    if (!body.condominiumId) return jsonError("badRequest");
    return jsonOk(
      portalCreateRequest(email, {
        condominiumId: body.condominiumId,
        type: body.type,
        unit: body.unit,
        subject: body.subject,
        notes: body.notes,
        facility: body.facility,
        requestedDate: body.requestedDate,
        endDate: body.endDate,
        timeSlot: body.timeSlot,
      }),
    );
  } catch (err) {
    return handleRouteError(err);
  }
});

export const PATCH = apiRoute(async function PATCH(request: Request) {
  try {
    const email = await requireSessionEmail();
    const body = (await request.json()) as {
      action?: string;
      condominiumId?: string;
      requestId?: string;
    };
    if (
      body.action !== "cancel" ||
      !body.condominiumId ||
      !body.requestId
    ) {
      return jsonError("badRequest");
    }
    return jsonOk(
      portalCancelRequest(email, body.condominiumId, body.requestId),
    );
  } catch (err) {
    return handleRouteError(err);
  }
});
