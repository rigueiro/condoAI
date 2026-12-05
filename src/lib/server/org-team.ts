import { DEMO_EMAIL } from "@/lib/auth/constants";
import {
  isAssignableTeamRole,
  type OrgTeamMember,
  type TeamRole,
  type TeamStatus,
} from "@/lib/team/types";
import { readStore, updateStore } from "./store";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function todayIso(): string {
  return new Date().toISOString();
}

function isTransitionExpired(
  member: OrgTeamMember,
  now = Date.now(),
): boolean {
  if (!member.transitionUntil) return false;
  const until = Date.parse(member.transitionUntil);
  return !Number.isNaN(until) && until < now;
}

/** Mark handoff-transition members past transitionUntil as inactive. */
function expireTransitionMembers(hostEmail?: string): void {
  const now = Date.now();
  updateStore((store) => {
    const hosts = hostEmail
      ? [normalizeEmail(hostEmail)]
      : Object.keys(store.orgTeamsByHost);
    for (const host of hosts) {
      const team = store.orgTeamsByHost[host] ?? [];
      let changed = false;
      const next = team.map((member) => {
        if (
          member.status !== "inactive" &&
          isTransitionExpired(member, now)
        ) {
          changed = true;
          return { ...member, status: "inactive" as TeamStatus };
        }
        return member;
      });
      if (changed) store.orgTeamsByHost[host] = next;
    }
  });
}

function readTeam(hostEmail: string): OrgTeamMember[] {
  const key = normalizeEmail(hostEmail);
  expireTransitionMembers(key);
  return readStore().orgTeamsByHost[key] ?? [];
}

function saveTeam(hostEmail: string, members: OrgTeamMember[]): void {
  const key = normalizeEmail(hostEmail);
  updateStore((store) => {
    store.orgTeamsByHost[key] = members;
  });
}

function accountDisplayName(email: string): string {
  const account = readStore().accounts[normalizeEmail(email)];
  return account?.name ?? email.split("@")[0] ?? email;
}

function hasOwnWorkspace(email: string): boolean {
  const key = normalizeEmail(email);
  const portfolio = readStore().portfolios[key];
  return Boolean(
    portfolio?.organization || (portfolio?.condominiums?.length ?? 0) > 0,
  );
}

export function findTeamMembership(
  memberEmail: string,
): { hostEmail: string; member: OrgTeamMember } | null {
  const key = normalizeEmail(memberEmail);
  expireTransitionMembers();
  const store = readStore();
  for (const [hostEmail, members] of Object.entries(store.orgTeamsByHost)) {
    const member = members.find(
      (item) =>
        item.memberEmail === key &&
        (item.status === "active" || item.status === "invited") &&
        !isTransitionExpired(item),
    );
    if (member) {
      return { hostEmail, member };
    }
  }
  return null;
}

function activateTeamMember(memberEmail: string): void {
  const key = normalizeEmail(memberEmail);
  updateStore((store) => {
    for (const host of Object.keys(store.orgTeamsByHost)) {
      store.orgTeamsByHost[host] = store.orgTeamsByHost[host].map((member) => {
        if (member.memberEmail !== key || member.status !== "invited") {
          return member;
        }
        return {
          ...member,
          status: "active" as TeamStatus,
          activatedAt: todayIso(),
        };
      });
    }
  });
}

export function resolveManagerContext(sessionEmail: string): {
  workspaceEmail: string;
  role: TeamRole;
} | null {
  const key = normalizeEmail(sessionEmail);
  activateTeamMember(key);

  if (key === DEMO_EMAIL || hasOwnWorkspace(key)) {
    return { workspaceEmail: key, role: "owner" };
  }

  const membership = findTeamMembership(key);
  if (membership) {
    return {
      workspaceEmail: normalizeEmail(membership.hostEmail),
      role: membership.member.role,
    };
  }

  return null;
}

function buildOwnerMember(hostEmail: string): OrgTeamMember {
  const key = normalizeEmail(hostEmail);
  const account = readStore().accounts[key];
  return {
    id: `owner-${key}`,
    memberEmail: key,
    displayName: account?.name ?? accountDisplayName(key),
    role: "owner",
    status: "active",
    invitedAt: todayIso(),
    activatedAt: todayIso(),
    lastActiveAt: todayIso(),
  };
}

function teamWithOwner(hostEmail: string): OrgTeamMember[] {
  const existing = readTeam(hostEmail);
  if (existing.some((member) => member.role === "owner")) {
    return existing;
  }
  return [buildOwnerMember(hostEmail), ...existing];
}

export function listTeamMembers(hostEmail: string): OrgTeamMember[] {
  return teamWithOwner(hostEmail).filter((member) => member.status !== "inactive");
}

export function inviteTeamMember(
  hostEmail: string,
  input: {
    memberEmail: string;
    role: TeamRole;
    displayName?: string;
    transitionUntil?: string;
  },
): OrgTeamMember {
  const hostKey = normalizeEmail(hostEmail);
  const memberKey = normalizeEmail(input.memberEmail);

  if (memberKey === hostKey) {
    throw new Error("cannotInviteSelf");
  }
  if (input.role === "owner") {
    throw new Error("badRequest");
  }
  if (!isAssignableTeamRole(input.role)) {
    throw new Error("badRequest");
  }

  const team = teamWithOwner(hostKey);
  const duplicate = team.find(
    (member) =>
      member.memberEmail === memberKey && member.status !== "inactive",
  );
  if (duplicate) {
    throw new Error("teamMemberExists");
  }

  const hasAccount = Boolean(readStore().accounts[memberKey]);
  const invited: OrgTeamMember = {
    id: crypto.randomUUID(),
    memberEmail: memberKey,
    displayName: input.displayName?.trim() || accountDisplayName(memberKey),
    role: input.role,
    status: hasAccount ? "active" : "invited",
    invitedAt: todayIso(),
    activatedAt: hasAccount ? todayIso() : undefined,
    transitionUntil: input.transitionUntil,
  };

  saveTeam(hostKey, [...team, invited]);
  return invited;
}

export function updateTeamMemberRole(
  hostEmail: string,
  memberId: string,
  role: TeamRole,
): OrgTeamMember {
  if (role === "owner") {
    throw new Error("badRequest");
  }
  if (!isAssignableTeamRole(role)) {
    throw new Error("badRequest");
  }

  const hostKey = normalizeEmail(hostEmail);
  const team = teamWithOwner(hostKey);
  const index = team.findIndex((member) => member.id === memberId);
  if (index < 0) {
    throw new Error("notFound");
  }
  if (team[index].role === "owner") {
    throw new Error("forbidden");
  }

  const updated = { ...team[index], role };
  const next = [...team];
  next[index] = updated;
  saveTeam(hostKey, next);
  return updated;
}

export function removeTeamMember(hostEmail: string, memberId: string): void {
  const hostKey = normalizeEmail(hostEmail);
  const team = teamWithOwner(hostKey);
  const target = team.find((member) => member.id === memberId);
  if (!target) {
    throw new Error("notFound");
  }
  if (target.role === "owner") {
    throw new Error("forbidden");
  }

  const next = team.map((member) =>
    member.id === memberId
      ? { ...member, status: "inactive" as TeamStatus }
      : member,
  );
  saveTeam(hostKey, next);
}

export function touchTeamActivity(sessionEmail: string): void {
  const key = normalizeEmail(sessionEmail);
  const membership = findTeamMembership(key);
  if (!membership) return;

  const hostKey = normalizeEmail(membership.hostEmail);
  const team = readTeam(hostKey);
  const next = team.map((member) =>
    member.memberEmail === key
      ? { ...member, lastActiveAt: todayIso() }
      : member,
  );
  saveTeam(hostKey, next);
}

export function isOrgTeamMember(email: string): boolean {
  return findTeamMembership(email) !== null;
}

export function toTeamMemberView(
  member: OrgTeamMember,
  sessionEmail: string,
) {
  const account = readStore().accounts[member.memberEmail];
  const sessionKey = sessionEmail.trim().toLowerCase();
  return {
    id: member.id,
    name: account?.name ?? member.displayName,
    email: member.memberEmail,
    role: member.role,
    status: member.status,
    lastActiveAt: member.lastActiveAt,
    transitionUntil: member.transitionUntil,
    isCurrentUser: member.memberEmail === sessionKey,
  };
}
