import { describe, expect, it } from "vitest";
import {
  isManagerOnlyRoute,
  managerSectionFor,
  resolveRouteAccess,
} from "./route-access";

describe("managerSectionFor", () => {
  it("matches a section and its nested routes", () => {
    expect(managerSectionFor("/finance")?.path).toBe("/finance");
    expect(managerSectionFor("/owners-management/abc")?.path).toBe(
      "/owners-management",
    );
  });

  it("does not match unrelated or look-alike paths", () => {
    expect(managerSectionFor("/portal/extract")).toBeNull();
    expect(managerSectionFor("/finances")).toBeNull();
    expect(managerSectionFor("/account")).toBeNull();
  });
});

describe("resolveRouteAccess", () => {
  it("sends portal-only users away from manager pages", () => {
    expect(resolveRouteAccess("/finance", "portal", null)).toEqual({
      allowed: false,
      redirectTo: "/portal",
    });
    expect(resolveRouteAccess("/dashboard", "portal", null)).toEqual({
      allowed: false,
      redirectTo: "/portal",
    });
  });

  it("lets portal users use portal and shared pages", () => {
    expect(resolveRouteAccess("/portal/extract", "portal", null).allowed).toBe(true);
    expect(resolveRouteAccess("/profile", "portal", null).allowed).toBe(true);
  });

  it("keeps portal users off manager-only routes", () => {
    expect(isManagerOnlyRoute("/account")).toBe(true);
    expect(resolveRouteAccess("/account", "portal", null)).toEqual({
      allowed: false,
      redirectTo: "/portal",
    });
    expect(resolveRouteAccess("/account", "manager", "owner").allowed).toBe(
      true,
    );
  });

  it("lets every team role read manager pages", () => {
    for (const role of ["owner", "admin", "manager", "staff", "viewer"] as const) {
      expect(resolveRouteAccess("/finance", "manager", role).allowed).toBe(true);
    }
  });

  it("allows manager mode when the role is not yet known", () => {
    expect(resolveRouteAccess("/finance", "manager", null).allowed).toBe(true);
  });
});
