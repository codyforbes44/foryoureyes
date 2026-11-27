import { describe, expect, it } from "vitest";

import { deviceSchema, prescriptionSchema, toNumber } from "./schema";

const eye = { sphere: -2.25, cylinder: -0.75, axis: 90, add: 1 };
const valid = { label: "My glasses", od: eye, os: eye };
const accepts = (od: Partial<typeof eye>) =>
  prescriptionSchema.safeParse({ ...valid, od: { ...eye, ...od } }).success;

describe("prescriptionSchema", () => {
  it("accepts a valid prescription", () => {
    expect(prescriptionSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts sphere at the limits and rejects it outside -20 to +20", () => {
    expect(accepts({ sphere: -20 })).toBe(true);
    expect(accepts({ sphere: 20 })).toBe(true);
    expect(accepts({ sphere: -20.25 })).toBe(false);
    expect(accepts({ sphere: 20.25 })).toBe(false);
  });

  it("accepts cylinder at the limits and rejects it outside -10 to +10", () => {
    expect(accepts({ cylinder: -10 })).toBe(true);
    expect(accepts({ cylinder: 10 })).toBe(true);
    expect(accepts({ cylinder: -10.25 })).toBe(false);
    expect(accepts({ cylinder: 10.25 })).toBe(false);
  });

  it("rejects axis outside 0 to 180", () => {
    expect(accepts({ axis: 180 })).toBe(true);
    expect(accepts({ axis: 181 })).toBe(false);
    expect(accepts({ axis: -1 })).toBe(false);
  });

  it("accepts add at the limits and rejects it outside 0 to +4", () => {
    expect(accepts({ add: 0 })).toBe(true);
    expect(accepts({ add: 4 })).toBe(true);
    expect(accepts({ add: -0.25 })).toBe(false);
    expect(accepts({ add: 4.25 })).toBe(false);
  });

  it("rejects values that are not in 0.25 steps", () => {
    expect(accepts({ sphere: -2.1 })).toBe(false);
    expect(accepts({ cylinder: -0.6 })).toBe(false);
    expect(accepts({ add: 1.1 })).toBe(false);
  });

  it("rejects an axis of 0 when cylinder is non-zero", () => {
    expect(accepts({ cylinder: -0.75, axis: 0 })).toBe(false);
  });

  it("accepts an axis of 0 when cylinder is 0", () => {
    expect(accepts({ cylinder: 0, axis: 0 })).toBe(true);
  });
});

describe("toNumber", () => {
  it("treats blank as 0", () => {
    expect(toNumber("")).toBe(0);
    expect(toNumber("   ")).toBe(0);
  });

  it("parses signed values", () => {
    expect(toNumber("-2.50")).toBe(-2.5);
    expect(toNumber("+1.25")).toBe(1.25);
    expect(toNumber("3")).toBe(3);
  });

  it("converts a Unicode minus sign", () => {
    expect(toNumber("−3.00")).toBe(-3);
  });

  it("converts a comma decimal separator", () => {
    expect(toNumber("1,75")).toBe(1.75);
    expect(toNumber("−1,25")).toBe(-1.25);
  });

  it("returns NaN for a lone plus or minus sign", () => {
    expect(toNumber("+")).toBeNaN();
    expect(toNumber("-")).toBeNaN();
    expect(toNumber("−")).toBeNaN();
  });
});

describe("deviceSchema", () => {
  const device = {
    type: "ios" as const,
    screenInches: 6.1,
    viewingDistanceCm: 40,
    scaleCorrected: 1,
    scaleUncorrected: 2,
  };
  const ok = (extra: Partial<typeof device>) =>
    deviceSchema.safeParse({ ...device, ...extra }).success;

  it("accepts a valid device and keeps its values as entered", () => {
    const parsed = deviceSchema.safeParse(device);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data).toEqual(device);
  });

  it("rejects screen size outside 3 to 100 inches", () => {
    expect(ok({ screenInches: 3 })).toBe(true);
    expect(ok({ screenInches: 100 })).toBe(true);
    expect(ok({ screenInches: 2.9 })).toBe(false);
    expect(ok({ screenInches: 100.1 })).toBe(false);
  });

  it("rejects viewing distance outside 10 to 300 cm", () => {
    expect(ok({ viewingDistanceCm: 10 })).toBe(true);
    expect(ok({ viewingDistanceCm: 300 })).toBe(true);
    expect(ok({ viewingDistanceCm: 9 })).toBe(false);
    expect(ok({ viewingDistanceCm: 301 })).toBe(false);
  });

  it("fails validation instead of clamping an out-of-range value", () => {
    const parsed = deviceSchema.safeParse({ ...device, screenInches: 500, viewingDistanceCm: 1 });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const paths = parsed.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toContain("screenInches");
      expect(paths).toContain("viewingDistanceCm");
    }
  });
});
