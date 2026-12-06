import type { DeliverInput } from "@/lib/delivery/types";
import { writeActionForDeliveryKind } from "@/lib/delivery/permissions";
import {
  appendOutboundMessage,
  listOutbox,
} from "@/lib/server/delivery";
import { requireManagerAccess } from "@/lib/server/manager-access";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";

export const GET = apiRoute(async function GET() {
  try {
    // Any signed-in manager may audit the workspace outbox.
    const { workspaceEmail } = await requireManagerAccess();
    return jsonOk({ messages: listOutbox(workspaceEmail) });
  } catch (err) {
    return handleRouteError(err);
  }
});

export const POST = apiRoute(async function POST(request: Request) {
  try {
    const ctx = await requireManagerAccess();
    const body = (await request.json()) as DeliverInput;
    if (!body?.channel || !body?.to || !body?.body || !body?.kind) {
      return jsonError("badRequest");
    }
    const writeAction = writeActionForDeliveryKind(body.kind);
    if (!ctx.can(writeAction)) {
      throw new Error("forbidden");
    }
    const message = appendOutboundMessage(ctx.workspaceEmail, body);
    if (!message) return jsonError("badRequest");
    return jsonOk({ message }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
});
