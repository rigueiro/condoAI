import {
  recordPaymentsBatch,
  type RecordPaymentsBatchInput,
} from "@/lib/server/collections";
import { requireManagerAccess } from "@/lib/server/manager-access";
import { handleRouteError, jsonOk } from "@/lib/server/http";
import { apiRoute } from "@/lib/server/api-route";

export const POST = apiRoute(async function POST(request: Request) {
  try {
    const { workspaceEmail } = await requireManagerAccess("recordPayment");
    const body = (await request.json()) as RecordPaymentsBatchInput;
    const result = recordPaymentsBatch(workspaceEmail, body);
    return jsonOk({
      state: result.state,
      results: result.results,
      imported: result.imported,
      failed: result.failed,
    });
  } catch (err) {
    return handleRouteError(err);
  }
});
