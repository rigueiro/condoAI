import { describe, expect, it } from "vitest";
import { buildNavigation, flattenForCommandPalette } from "./build-nav";

const t = (key: string) => key;

describe("buildNavigation permissions", () => {
  it("shows only dashboard while manager role is loading", () => {
    const nav = buildNavigation(t, { portal: false, role: null });
    expect(nav).toHaveLength(1);
    expect(nav[0]).toMatchObject({
      type: "link",
      link: { path: "/dashboard" },
    });
    expect(flattenForCommandPalette(nav)).toHaveLength(1);
  });

  it("includes finance for viewer (shared read set)", () => {
    const nav = buildNavigation(t, { portal: false, role: "viewer" });
    const paths = flattenForCommandPalette(nav).map((item) => item.path);
    expect(paths).toContain("/finance");
    expect(paths).toContain("/documents");
  });
});
