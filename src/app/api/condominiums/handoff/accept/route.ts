import { acceptCondoHandoff } from "@/lib/server/condominium-handoff";
import { requireSessionEmail } from "@/lib/server/session";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";

export const POST = apiRoute(async function POST(request: Request) {
  try {
    const email = await requireSessionEmail();
    const body = (await request.json()) as {
      handoffId?: string;
      confirmTransfer?: boolean;
    };
    if (!body.handoffId) return jsonError("badRequest");
    const result = acceptCondoHandoff(email, {
      handoffId: body.handoffId,
      confirmTransfer: body.confirmTransfer,
    });
    return jsonOk(result);
  } catch (err) {
    return handleRouteError(err);
  }
});
