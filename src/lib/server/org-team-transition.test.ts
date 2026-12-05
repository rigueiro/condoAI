import { beforeEach, describe, expect, it } from "vitest";
import { cloneEmptyStore, writeStore } from "./store";
import {
  findTeamMembership,
  inviteTeamMember,
  listTeamMembers,
} from "./org-team";

describe("org team transitionUntil", () => {
  beforeEach(() => {
    writeStore(cloneEmptyStore());
  });

  it("expires transition members and hides them from membership lookup", () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    inviteTeamMember("host@example.com", {
      memberEmail: "pro@example.com",
      role: "manager",
      transitionUntil: past,
    });

    // Force account existence path isn't required; status starts invited/active.
    expect(findTeamMembership("pro@example.com")).toBeNull();
    expect(
      listTeamMembers("host@example.com").some(
        (member) => member.memberEmail === "pro@example.com",
      ),
    ).toBe(false);
  });

  it("keeps active transition members until the deadline", () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    writeStore({
      ...cloneEmptyStore(),
      accounts: {
        "pro@example.com": {
          id: "1",
          email: "pro@example.com",
          name: "Pro",
          password: "x",
          role: "Property Manager",
        },
      },
    });
    inviteTeamMember("host@example.com", {
      memberEmail: "pro@example.com",
      role: "manager",
      transitionUntil: future,
    });

    const membership = findTeamMembership("pro@example.com");
    expect(membership?.hostEmail).toBe("host@example.com");
    expect(membership?.member.transitionUntil).toBe(future);
  });
});
