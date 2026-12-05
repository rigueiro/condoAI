import { describe, expect, it } from "vitest";
import { UserRole } from "@/app/types";
import {
  postSignupPath,
  primaryInviteRole,
  roleCodeForSignupIntent,
} from "./signup-intent";

describe("signup intent helpers", () => {
  it("picks the highest invite role", () => {
    expect(
      primaryInviteRole([UserRole.Resident, UserRole.BoardMember]),
    ).toBe(UserRole.BoardMember);
  });

  it("maps intents to role codes", () => {
    expect(roleCodeForSignupIntent("professional")).toBe(
      UserRole.PropertyManager,
    );
    expect(roleCodeForSignupIntent("selfAdmin")).toBe(
      UserRole.PropertyManager,
    );
    expect(roleCodeForSignupIntent("portal", UserRole.BoardMember)).toBe(
      UserRole.BoardMember,
    );
  });

  it("routes after signup", () => {
    expect(postSignupPath("portal")).toBe("/portal");
    expect(postSignupPath("selfAdmin")).toBe("/onboarding?intent=selfAdmin");
    expect(postSignupPath("professional")).toBe("/onboarding");
  });
});
