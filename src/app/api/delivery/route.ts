import type { DeliverInput } from "@/lib/delivery/types";
import {
  appendOutboundMessage,
  listOutbox,
} from "@/lib/server/delivery";
import { requireManagerAccess } from "@/lib/server/manager-access";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";

export const GET = apiRoute(async function GET() {
  try {
    const { workspaceEmail } = await requireManagerAccess("readCollections");
    return jsonOk({ messages: listOutbox(workspaceEmail) });
  } catch (err) {
    return handleRouteError(err);
  }
});

export const POST = apiRoute(async function POST(request: Request) {
  try {
    const { workspaceEmail } = await requireManagerAccess("writeCollections");
    const body = (await request.json()) as DeliverInput;
    if (!body?.channel || !body?.to || !body?.body || !body?.kind) {
      return jsonError("badRequest");
    }
    const message = appendOutboundMessage(workspaceEmail, body);
    if (!message) return jsonError("badRequest");
    return jsonOk({ message }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
});
