import { declineCondoHandoff } from "@/lib/server/condominium-handoff";
import { requireSessionEmail } from "@/lib/server/session";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";

export const POST = apiRoute(async function POST(request: Request) {
  try {
    const email = await requireSessionEmail();
    const body = (await request.json()) as { handoffId?: string };
    if (!body.handoffId) return jsonError("badRequest");
    const offer = declineCondoHandoff(email, body.handoffId);
    return jsonOk({ offer });
  } catch (err) {
    return handleRouteError(err);
  }
});
