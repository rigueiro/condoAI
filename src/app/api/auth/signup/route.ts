import { NextResponse } from "next/server";
import {
  postSignupPath,
  type SignupIntent,
} from "@/lib/auth/signup-intent";
import { registerAccount, resolveSignupIntent } from "@/lib/server/auth";
import { isPlaygroundMode } from "@/lib/server/playground-mode";
import {
  applySessionCookie,
  createSession,
} from "@/lib/server/session";
import { rebindPlaygroundSession } from "@/lib/server/playground-store";
import { apiRoute } from "@/lib/server/api-route";
import { handleRouteError, jsonError, jsonOk } from "@/lib/server/http";

export const POST = apiRoute(async (request) => {
  try {
    if (isPlaygroundMode()) {
      return jsonError("playgroundDisabled", 403);
    }
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
      rememberMe?: boolean;
      intent?: SignupIntent;
    };
    const name = body.name?.trim() ?? "";
    const email = body.email?.trim() ?? "";
    const password = body.password ?? "";
    if (!name || !email || !password) {
      return NextResponse.json({ error: "signupFailed" }, { status: 400 });
    }
    const { intent } = resolveSignupIntent(email, body.intent);
    const user = registerAccount(name, email, password, intent);
    const rememberMe = body.rememberMe !== false;
    const { sessionId } = createSession(user.email, rememberMe);
    rebindPlaygroundSession(sessionId);
    const response = jsonOk({
      user,
      intent,
      redirectTo: postSignupPath(intent),
    });
    applySessionCookie(response, sessionId, rememberMe);
    return response;
  } catch (err) {
    return handleRouteError(err);
  }
});
