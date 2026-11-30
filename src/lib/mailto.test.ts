import { describe, expect, it } from "vitest";
import { mailtoHref } from "./mailto";

describe("mailtoHref", () => {
  it("addresses a single recipient directly", () => {
    expect(mailtoHref(["ana@example.com"])).toBe("mailto:ana@example.com");
  });

  it("puts several recipients in BCC and drops blanks and duplicates", () => {
    const href = mailtoHref(["a@x.pt", " b@x.pt ", "", "a@x.pt"]);
    expect(href).toBe("mailto:?bcc=a%40x.pt%2Cb%40x.pt");
  });

  it("encodes the subject with %20 instead of +", () => {
    expect(mailtoHref(["a@x.pt"], { subject: "Payment reminder" })).toBe(
      "mailto:a@x.pt?subject=Payment%20reminder",
    );
  });
});
