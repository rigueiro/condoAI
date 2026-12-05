import { listPendingHandoffsForTarget } from "@/lib/server/condominium-handoff";
import { requireSessionEmail } from "@/lib/server/session";
import { handleRouteError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";

export const GET = apiRoute(async function GET() {
  try {
    const email = await requireSessionEmail();
    return jsonOk({ offers: listPendingHandoffsForTarget(email) });
  } catch (err) {
    return handleRouteError(err);
  }
});
