import { describe, expect, it } from "vitest";
import { PHONE_MESSAGE, normalisePhone, phoneNationalSchema, phoneSchema } from "./phone";

describe("normalisePhone", () => {
  it.each([
    ["+919876543210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["09876543210", "+919876543210"],
    ["9876543210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["+91-98765-43210", "+919876543210"],
    ["(+91) 98765 43210", "+919876543210"],
    ["  98765 43210  ", "+919876543210"],
    ["+91 (987) 654-3210", "+919876543210"],
    ["+917000000000", "+917000000000"],
    ["+918000000000", "+918000000000"],
    ["+916000000000", "+916000000000"],
  ])("accepts %s", (input, expected) => {
    expect(normalisePhone(input)).toBe(expected);
  });

  it.each([
    ["5876543210"],
    ["+915876543210"],
    ["+91987654321"],
    ["+9198765432101"],
    ["+91987654321a"],
    ["987654321"],
    ["0091 9876543210x"],
    ["+1 555 010 9999"],
    [""],
    ["not a number"],
    ["+9198765432"],
  ])("rejects %s", (input) => {
    expect(normalisePhone(input)).toBeNull();
  });

  it("treats a missing value as invalid", () => {
    // @ts-expect-error the runtime guard must survive a non-string
    expect(normalisePhone(null)).toBeNull();
  });
});

describe("phoneSchema", () => {
  it("normalises a valid number", () => {
    const result = phoneSchema.safeParse("+91 98765 43210");
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toBe("+919876543210");
  });

  it("uses the agreed message for a bad number", () => {
    const result = phoneSchema.safeParse("+91 12345 67890");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.message).toBe(PHONE_MESSAGE);
  });
});

describe("phoneNationalSchema", () => {
  it("turns ten digits into a stored number", () => {
    expect(phoneNationalSchema.parse("98765 43210")).toBe("+919876543210");
  });

  it("rejects a number that starts with 5", () => {
    expect(phoneNationalSchema.safeParse("5876543210").success).toBe(false);
  });
});
