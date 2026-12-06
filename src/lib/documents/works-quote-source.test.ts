import { describe, expect, it } from "vitest";
import {
  formatWorksQuoteSourceId,
  parseWorksQuoteSourceId,
  worksProjectIdFromSourceId,
} from "./works-quote-source";

describe("works-quote sourceId helpers", () => {
  it("round-trips project and quote ids", () => {
    const sourceId = formatWorksQuoteSourceId("proj-1", "quote-2");
    expect(sourceId).toBe("proj-1:quote-2");
    expect(parseWorksQuoteSourceId(sourceId)).toEqual({
      projectId: "proj-1",
      quoteId: "quote-2",
    });
  });

  it("rejects malformed source ids", () => {
    expect(parseWorksQuoteSourceId("")).toBeNull();
    expect(parseWorksQuoteSourceId("proj-only")).toBeNull();
    expect(parseWorksQuoteSourceId(":quote")).toBeNull();
    expect(parseWorksQuoteSourceId("proj:")).toBeNull();
    expect(parseWorksQuoteSourceId("a:b:c")).toBeNull();
  });

  it("falls back to the whole id for legacy project-only links", () => {
    expect(worksProjectIdFromSourceId("legacy-project")).toBe("legacy-project");
    expect(worksProjectIdFromSourceId("proj-1:quote-2")).toBe("proj-1");
  });
});
