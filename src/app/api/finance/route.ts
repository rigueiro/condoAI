import type { AnnualBudget, BankAccount, Expense } from "@/types";
import {
  closeAccountingExercise,
  deleteAccount,
  deleteBudget,
  deleteExpense,
  getFinance,
  issueExtraordinaryQuota,
  markBudgetApproved,
  putAccount,
  putBudget,
  putExpense,
  reopenAccountingExercise,
} from "@/lib/server/finance";
import { syncFinanceExpenseDocument } from "@/lib/server/documents";
import { requireManagerAccess } from "@/lib/server/manager-access";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";
import type {
  ClosedExerciseSnapshot,
  IssueExtraordinaryInput,
} from "@/lib/finance/types";
import { apiRoute } from "@/lib/server/api-route";
import type { ManagerAction } from "@/lib/team/permissions";

const PATCH_PERMISSION: Record<string, ManagerAction> = {
  upsertBudget: "writeFinance",
  removeBudget: "writeFinance",
  approveBudget: "writeFinance",
  upsertExpense: "writeFinance",
  removeExpense: "writeFinance",
  upsertAccount: "writeFinance",
  removeAccount: "writeFinance",
  issueExtraordinary: "writeFinance",
  closeExercise: "writeFinance",
  reopenExercise: "writeFinance",
};

function hasCondoEntity<T extends { id?: string; condominiumId?: string }>(
  entity: T | undefined,
): entity is T & { id: string; condominiumId: string } {
  return Boolean(entity?.id && entity.condominiumId);
}

export const GET = apiRoute(async function GET() {
  try {
    const { workspaceEmail } = await requireManagerAccess("readFinance");
    return jsonOk({ state: getFinance(workspaceEmail) });
  } catch (err) {
    return handleRouteError(err);
  }
})

export const PATCH = apiRoute(async function PATCH(request: Request) {
  try {
    const ctx = await requireManagerAccess();
    const body = (await request.json()) as {
      action?: string;
      budget?: AnnualBudget;
      expense?: Expense;
      account?: BankAccount;
      id?: string;
      condominiumId?: string;
      description?: string;
      totalAmount?: number | string;
      date?: string;
      dueDate?: string;
      year?: number;
      note?: string | null;
      snapshot?: ClosedExerciseSnapshot;
    };

    const permission = body.action ? PATCH_PERMISSION[body.action] : undefined;
    if (!permission || !ctx.can(permission)) {
      throw new Error("forbidden");
    }

    const workspaceEmail = ctx.workspaceEmail;

    switch (body.action) {
      case "upsertBudget":
        return hasCondoEntity(body.budget)
          ? jsonOk({ state: putBudget(workspaceEmail, body.budget) })
          : jsonError("badRequest");
      case "removeBudget":
        return body.id
          ? jsonOk({ state: deleteBudget(workspaceEmail, body.id) })
          : jsonError("badRequest");
      case "approveBudget":
        return body.id
          ? jsonOk({ state: markBudgetApproved(workspaceEmail, body.id) })
          : jsonError("badRequest");
      case "upsertExpense": {
        if (!hasCondoEntity(body.expense)) return jsonError("badRequest");
        const state = putExpense(workspaceEmail, body.expense);
        syncFinanceExpenseDocument(workspaceEmail, body.expense);
        return jsonOk({ state });
      }
      case "removeExpense":
        return body.id
          ? jsonOk({ state: deleteExpense(workspaceEmail, body.id) })
          : jsonError("badRequest");
      case "upsertAccount":
        return hasCondoEntity(body.account)
          ? jsonOk({ state: putAccount(workspaceEmail, body.account) })
          : jsonError("badRequest");
      case "removeAccount":
        return body.id
          ? jsonOk({ state: deleteAccount(workspaceEmail, body.id) })
          : jsonError("badRequest");
      case "issueExtraordinary": {
        const extra: IssueExtraordinaryInput = {
          condominiumId: body.condominiumId ?? "",
          description: body.description ?? "",
          totalAmount: body.totalAmount ?? 0,
          date: body.date,
          dueDate: body.dueDate,
        };
        return extra.condominiumId && extra.description
          ? jsonOk({ state: issueExtraordinaryQuota(workspaceEmail, extra) })
          : jsonError("badRequest");
      }
      case "closeExercise": {
        if (
          !body.condominiumId ||
          typeof body.year !== "number" ||
          !body.snapshot
        ) {
          return jsonError("badRequest");
        }
        return jsonOk({
          state: closeAccountingExercise(workspaceEmail, {
            condominiumId: body.condominiumId,
            year: body.year,
            snapshot: body.snapshot,
            note: body.note,
            closedByEmail: ctx.sessionEmail ?? null,
          }),
        });
      }
      case "reopenExercise":
        return body.condominiumId && typeof body.year === "number"
          ? jsonOk({
              state: reopenAccountingExercise(
                workspaceEmail,
                body.condominiumId,
                body.year,
              ),
            })
          : jsonError("badRequest");
      default:
        return jsonError("badRequest");
    }
  } catch (err) {
    return handleRouteError(err);
  }
})
