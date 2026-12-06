import { describe, expect, it } from "vitest";
import type { ManagerDocument } from "./types";
import {
  canAttachArchiveFile,
  countMissingDocumentFiles,
  defaultVisibilityForAttach,
  isMissingDocumentFile,
} from "./missing";

function doc(overrides: Partial<ManagerDocument>): ManagerDocument {
  return {
    id: "d1",
    kind: "certificate",
    condominiumId: "c1",
    title: "Certidão",
    subtitle: null,
    date: "2026-01-01",
    file: null,
    source: "compliance",
    sourceId: "cert-1",
    ...overrides,
  };
}

describe("isMissingDocumentFile", () => {
  it("ignores text-only and attached files", () => {
    expect(isMissingDocumentFile(doc({}))).toBe(true);
    expect(isMissingDocumentFile(doc({ file: "data:..." }))).toBe(false);
    expect(isMissingDocumentFile(doc({ textOnly: true }))).toBe(false);
  });
});

describe("canAttachArchiveFile", () => {
  it("allows domain overlays but not property core dual-write rows", () => {
    expect(canAttachArchiveFile(doc({}))).toBe(true);
    expect(
      canAttachArchiveFile(
        doc({ source: "property", sourceId: "condo-1", kind: "constitutive-title" }),
      ),
    ).toBe(false);
  });
});

describe("countMissingDocumentFiles", () => {
  it("counts missing only", () => {
    expect(
      countMissingDocumentFiles([
        doc({ id: "1" }),
        doc({ id: "2", file: "x" }),
        doc({ id: "3", textOnly: true }),
      ]),
    ).toBe(1);
  });
});

describe("defaultVisibilityForAttach", () => {
  it("defaults portal for owner-facing kinds", () => {
    expect(defaultVisibilityForAttach("certificate")).toBe("portal");
    expect(defaultVisibilityForAttach("invoice")).toBe("manager");
  });
});
