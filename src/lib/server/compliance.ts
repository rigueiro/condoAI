import type { Certificate, InsurancePolicy } from "@/types";
import { isDemoEmail } from "@/lib/auth/constants";
import {
  removeCertificate,
  removePolicy,
  renewCertificate,
  renewPolicy,
  upsertCertificate,
  upsertPolicy,
} from "@/lib/compliance/storage";
import {
  EMPTY_COMPLIANCE,
  type ComplianceState,
} from "@/lib/compliance/types";
import { buildDemoCompliance } from "./demo";
import { readStore, writeStore } from "./store";

function normalizeCompliance(parsed: ComplianceState): ComplianceState {
  return {
    policies: Array.isArray(parsed.policies)
      ? parsed.policies.map((policy) => ({
          ...policy,
          file: policy.file ?? null,
        }))
      : [],
    certificates: Array.isArray(parsed.certificates)
      ? parsed.certificates
      : [],
    complianceDigestDate:
      typeof parsed.complianceDigestDate === "string"
        ? parsed.complianceDigestDate
        : null,
  };
}

function loadCompliance(email: string): {
  key: string;
  state: ComplianceState;
} {
  const key = email.trim().toLowerCase();
  const existing = readStore().compliance[key];
  if (existing) {
    return { key, state: normalizeCompliance(existing) };
  }
  if (isDemoEmail(key)) {
    return { key, state: buildDemoCompliance() };
  }
  return { key, state: { ...EMPTY_COMPLIANCE } };
}

/** Load compliance. Demo fixtures are in-memory until a mutation persists them. */
export function getCompliance(email: string): ComplianceState {
  return loadCompliance(email).state;
}

/** Single read→mutate→write, including first-touch demo seed. */
function mutateCompliance(
  email: string,
  mutator: (current: ComplianceState) => ComplianceState,
): ComplianceState {
  const { key, state } = loadCompliance(email);
  const next = normalizeCompliance(mutator(state));
  const store = readStore();
  store.compliance[key] = next;
  writeStore(store);
  return next;
}

export function putPolicy(
  email: string,
  policy: InsurancePolicy,
): ComplianceState {
  return mutateCompliance(email, (current) => upsertPolicy(current, policy));
}

export function deletePolicy(email: string, id: string): ComplianceState {
  return mutateCompliance(email, (current) => removePolicy(current, id));
}

export function markPolicyRenewed(
  email: string,
  id: string,
): ComplianceState {
  return mutateCompliance(email, (current) => renewPolicy(current, id));
}

export function markComplianceDigestSent(
  email: string,
  date = new Date().toISOString().slice(0, 10),
): ComplianceState {
  return mutateCompliance(email, (current) => ({
    ...current,
    complianceDigestDate: date,
  }));
}

export function putCertificate(
  email: string,
  certificate: Certificate,
): ComplianceState {
  return mutateCompliance(email, (current) =>
    upsertCertificate(current, certificate),
  );
}

export function deleteCertificate(
  email: string,
  id: string,
): ComplianceState {
  return mutateCompliance(email, (current) =>
    removeCertificate(current, id),
  );
}

export function markCertificateRenewed(
  email: string,
  id: string,
): ComplianceState {
  return mutateCompliance(email, (current) => renewCertificate(current, id));
}
