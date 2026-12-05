import {
  cancelCondoHandoffOffer,
  listHandoffsForSource,
  offerCondoHandoff,
} from "@/lib/server/condominium-handoff";
import { requireManagerAccess } from "@/lib/server/manager-access";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";

type Ctx = { params: Promise<{ id: string }> };

export const GET = apiRoute(async function GET(
  _request: Request,
  context: Ctx,
) {
  try {
    const { workspaceEmail } = await requireManagerAccess("transferCondominium");
    const { id } = await context.params;
    const offers = listHandoffsForSource(workspaceEmail).filter(
      (offer) => offer.condominiumId === id,
    );
    return jsonOk({ offers });
  } catch (err) {
    return handleRouteError(err);
  }
});

export const POST = apiRoute(async function POST(
  request: Request,
  context: Ctx,
) {
  try {
    const { workspaceEmail } = await requireManagerAccess("transferCondominium");
    const { id } = await context.params;
    const body = (await request.json()) as {
      targetHostEmail?: string;
      transitionMonths?: unknown;
      confirmTransfer?: boolean;
    };
    if (!body.targetHostEmail) return jsonError("badRequest");
    const offer = offerCondoHandoff(workspaceEmail, {
      condominiumId: id,
      targetHostEmail: body.targetHostEmail,
      transitionMonths: body.transitionMonths,
      confirmTransfer: body.confirmTransfer,
    });
    return jsonOk({ offer }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
});

export const DELETE = apiRoute(async function DELETE(
  request: Request,
  context: Ctx,
) {
  try {
    const { workspaceEmail } = await requireManagerAccess("transferCondominium");
    const { id } = await context.params;
    const handoffId = new URL(request.url).searchParams.get("handoffId");
    if (!handoffId) return jsonError("badRequest");
    const offer = cancelCondoHandoffOffer(workspaceEmail, handoffId);
    if (offer.condominiumId !== id) return jsonError("handoffNotFound");
    return jsonOk({ offer });
  } catch (err) {
    return handleRouteError(err);
  }
});
