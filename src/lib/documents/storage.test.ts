import { describe, expect, it } from "vitest";
import {
  mergeDocumentArchive,
  relatedDocumentKey,
  upsertStoredDocument,
} from "./storage";
import type { ManagerDocument, StoredDocument } from "./types";
import { EMPTY_DOCUMENTS } from "./types";

const projected: ManagerDocument[] = [
  {
    id: "title-c1",
    kind: "constitutive-title",
    condominiumId: "c1",
    title: "CRT 123",
    subtitle: null,
    date: "2020-01-01",
    file: null,
    source: "property",
    sourceId: "c1",
  },
];

describe("documents storage", () => {
  it("overlays related stored docs onto projections", () => {
    const stored: StoredDocument[] = [
      {
        id: "d1",
        condominiumId: "c1",
        kind: "constitutive-title",
        title: "CRT 123",
        subtitle: null,
        date: "2020-01-01",
        file: "data:application/pdf;base64,abc",
        source: "property",
        sourceId: "c1",
        visibility: "portal",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ];
    const merged = mergeDocumentArchive(projected, stored);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.file).toContain("data:application/pdf");
    expect(merged[0]?.persisted).toBe(true);
  });

  it("appends standalone uploads", () => {
    const state = upsertStoredDocument(EMPTY_DOCUMENTS, {
      condominiumId: "c1",
      kind: "general",
      title: "Nota",
      file: "data:application/pdf;base64,xyz",
      source: "documents",
      visibility: "portal",
    });
    const merged = mergeDocumentArchive(projected, state.documents);
    expect(merged).toHaveLength(2);
    expect(merged.some((row) => row.kind === "general")).toBe(true);
    expect(relatedDocumentKey(state.documents[0]!)).toBeNull();
  });

  it("dedupes related upserts by source key", () => {
    let state = upsertStoredDocument(EMPTY_DOCUMENTS, {
      condominiumId: "c1",
      kind: "constitutive-title",
      title: "A",
      file: "data:a",
      source: "property",
      sourceId: "c1",
      visibility: "portal",
    });
    state = upsertStoredDocument(state, {
      condominiumId: "c1",
      kind: "constitutive-title",
      title: "B",
      file: "data:b",
      source: "property",
      sourceId: "c1",
      visibility: "portal",
    });
    expect(state.documents).toHaveLength(1);
    expect(state.documents[0]?.title).toBe("B");
    expect(state.documents[0]?.file).toBe("data:b");
  });
});
