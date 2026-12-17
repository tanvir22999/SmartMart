import { describe, expect, it } from "vitest";
import { isCommonPassword } from "./password-policy.js";

describe("isCommonPassword", () => {
  it("rejects common passwords without regard to case or surrounding whitespace", () => {
    expect(isCommonPassword("Password123")).toBe(true);
    expect(isCommonPassword("Password123!")).toBe(true);
    expect(isCommonPassword("  QWERTY  ")).toBe(true);
    expect(isCommonPassword("１２３４５６７８")).toBe(true);
  });

  it("rejects repeated and sequential numeric patterns", () => {
    expect(isCommonPassword("aaaaaaaa")).toBe(true);
    expect(isCommonPassword("12345678")).toBe(true);
    expect(isCommonPassword("87654321")).toBe(true);
  });

  it("accepts a non-common passphrase", () => {
    expect(isCommonPassword("Correct-Horse-Battery!72")).toBe(false);
  });
});
