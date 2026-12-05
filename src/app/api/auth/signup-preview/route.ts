import { apiRoute } from "@/lib/server/api-route";
import { jsonOk } from "@/lib/server/http";
import { isPlaygroundMode } from "@/lib/server/playground-mode";
import { pendingInvitesForEmail } from "@/lib/server/memberships";
import { getPortfolio } from "@/lib/server/portfolio";
import { isValidEmail } from "@/lib/auth";

export const GET = apiRoute(async function GET(request: Request) {
  if (isPlaygroundMode()) {
    return jsonOk({ invites: [] as const });
  }
  const email = new URL(request.url).searchParams.get("email")?.trim() ?? "";
  if (!email || !isValidEmail(email)) {
    return jsonOk({ invites: [] as const });
  }

  const invites = pendingInvitesForEmail(email).map((membership) => {
    const portfolio = getPortfolio(membership.hostEmail);
    const condo = portfolio.condominiums.find(
      (row) => row.id === membership.condominiumId,
    );
    return {
      role: membership.role,
      condominiumId: membership.condominiumId,
      condominiumName: condo?.name ?? membership.condominiumId,
      hostEmail: membership.hostEmail,
    };
  });

  return jsonOk({ invites });
});
