import { describe, expect, it } from "vitest";
import { UserRole } from "@/app/types";
import { portalLinksFor, portalPathsForAny } from "./portal-links";

const keys = (access: Parameters<typeof portalLinksFor>[0]) =>
  portalLinksFor(access).map((l) => l.key);

describe("portalLinksFor", () => {
  it("gives a resident with an owner link the extract but no budget", () => {
    expect(keys({ role: UserRole.Resident, ownerId: "1" })).toEqual([
      "home",
      "extract",
      "documents",
      "occurrences",
      "requests",
      "announcements",
    ]);
  });

  it("hides the extract when the member is not linked to an owner", () => {
    expect(keys({ role: UserRole.BoardMember, ownerId: null })).toEqual([
      "home",
      "documents",
      "occurrences",
      "requests",
      "announcements",
      "budget",
    ]);
  });

  it("lets staff see documents, occurrences and announcements only", () => {
    expect(keys({ role: UserRole.Staff, ownerId: null })).toEqual([
      "home",
      "documents",
      "occurrences",
      "announcements",
    ]);
  });

  it("only offers home without any membership", () => {
    expect(keys(undefined)).toEqual(["home"]);
  });
});

describe("portalPathsForAny", () => {
  it("is the union across memberships", () => {
    const paths = portalPathsForAny([
      { role: UserRole.Resident, ownerId: "1" },
      { role: UserRole.BoardMember, ownerId: null },
    ]);
    expect(paths.has("/portal/extract")).toBe(true);
    expect(paths.has("/portal/budget")).toBe(true);
  });

  it("falls back to home when there are no memberships", () => {
    expect([...portalPathsForAny([])]).toEqual(["/portal"]);
  });
});
