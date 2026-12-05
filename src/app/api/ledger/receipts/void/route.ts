import { NextResponse } from "next/server";
import {
  voidPaymentReceipt,
  type VoidReceiptInput,
} from "@/lib/server/collections";
import { requireManagerAccess } from "@/lib/server/manager-access";
import { handleRouteError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";

export const POST = apiRoute(async function POST(request: Request) {
  try {
    const { workspaceEmail } = await requireManagerAccess("recordPayment");
    const body = (await request.json()) as VoidReceiptInput;
    if (!body?.receiptId) {
      return NextResponse.json({ error: "badRequest" }, { status: 400 });
    }
    const result = voidPaymentReceipt(workspaceEmail, body);
    return jsonOk({
      receiptId: result.receiptId,
      state: result.state,
    });
  } catch (err) {
    return handleRouteError(err);
  }
});
