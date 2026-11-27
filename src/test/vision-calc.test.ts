import { describe, expect, it } from "vitest";
import { computeSettings, selectedScale, pickStep } from "@/lib/vision/calc";
import { prescriptionSchema, deviceSchema } from "@/lib/vision/schema";
import type { DeviceInput, Prescription } from "@/lib/vision/types";
const rx: Prescription = {
  od: { sphere: -3, cylinder: 0, axis: 0, add: 0 },
  os: { sphere: -3, cylinder: 0, axis: 0, add: 0 },
};
const ios: DeviceInput = {
  type: "ios",
  screenInches: 6.1,
  viewingDistanceCm: 40,
  scaleCorrected: 1,
  scaleUncorrected: 2,
};
const setting = (result: ReturnType<typeof computeSettings>, id: string) =>
  result.settings.find((s) => s.id === id)?.value;
describe("personally chosen device settings", () => {
  it("maps the iOS default to 17pt", () =>
    expect(setting(computeSettings(rx, ios, true), "text-size")).toContain("17 pt"));
  it("keeps distinct with and without correction sizes", () => {
    expect(selectedScale(ios, true)).toBe(1);
    expect(selectedScale(ios, false)).toBe(2);
  });
  it("does not infer text size from sphere strength", () => {
    const high = { od: { ...rx.od, sphere: -20 }, os: { ...rx.os, sphere: 20 } };
    expect(computeSettings(high, ios, true).selectedScale).toBe(
      computeSettings(rx, ios, true).selectedScale,
    );
  });
  it("maps chosen 2x text to the next iOS text step", () =>
    expect(setting(computeSettings(rx, ios, false), "text-size")).toContain("40 pt"));
  it("picks a ceiling step", () => {
    expect(pickStep([1, 1.5, 2], 1.6)).toBe(2);
    expect(pickStep([1, 1.5, 2], 4)).toBe(2);
  });
  it("uses user choice for Android sizing", () =>
    expect(
      setting(
        computeSettings(rx, { ...ios, type: "android", scaleCorrected: 1.5 }, true),
        "font-size",
      ),
    ).toContain("150%"));
  it("uses a concrete Windows scaling value", () =>
    expect(
      setting(
        computeSettings(
          rx,
          {
            ...ios,
            type: "windows",
            resolutionWidth: 3840,
            resolutionHeight: 2160,
            scaleCorrected: 1.5,
          },
          true,
        ),
        "scale",
      ),
    ).toBe("150%"));
  it("offers the larger Mac resolution", () =>
    expect(
      setting(
        computeSettings(rx, { ...ios, type: "mac", scaleCorrected: 1.5 }, true),
        "resolution",
      ),
    ).toBe("Larger Text (far left)"));
  it("does not diagnose unreadability for a high prescription", () => {
    const r = computeSettings(
      { od: { ...rx.od, sphere: -20 }, os: { ...rx.os, sphere: -20 } },
      ios,
      false,
    );
    expect(r.withinTextControls).toBe(true);
    expect(r.selectedScale).toBe(2);
  });
  it("flags chosen enlargement outside estimated text controls", () =>
    expect(computeSettings(rx, { ...ios, scaleCorrected: 4 }, true).withinTextControls).toBe(
      false,
    ));
  it("does not publish a blur prediction", () =>
    expect(computeSettings(rx, ios, false)).not.toHaveProperty("blurDioptres"));
});
it("does not suggest an unsupported Android transparency control", () => {
  expect(
    computeSettings(rx, { ...ios, type: "android" }, true).settings.some(
      (s) => s.id === "transparency",
    ),
  ).toBe(false);
});

describe("prescription entry rules", () => {
  const values = { label: "My prescription", ...rx };
  it("accepts sphere -20 and +20", () =>
    expect(
      prescriptionSchema.safeParse({
        ...values,
        od: { ...rx.od, sphere: -20 },
        os: { ...rx.os, sphere: 20 },
      }).success,
    ).toBe(true));
  it("rejects sphere outside -20 to +20", () =>
    expect(
      prescriptionSchema.safeParse({ ...values, od: { ...rx.od, sphere: -20.25 } }).success,
    ).toBe(false));
  it("rejects cylinder outside -10 to +10", () =>
    expect(
      prescriptionSchema.safeParse({ ...values, od: { ...rx.od, cylinder: 10.25, axis: 180 } })
        .success,
    ).toBe(false));
  it("requires integer axis 1 to 180 when cylinder is present", () => {
    expect(
      prescriptionSchema.safeParse({ ...values, od: { ...rx.od, cylinder: -1, axis: 180 } })
        .success,
    ).toBe(true);
    expect(
      prescriptionSchema.safeParse({ ...values, od: { ...rx.od, cylinder: -1, axis: 0 } }).success,
    ).toBe(false);
    expect(
      prescriptionSchema.safeParse({ ...values, od: { ...rx.od, cylinder: -1, axis: 180.25 } })
        .success,
    ).toBe(false);
  });
  it("rejects add outside 0 to 4", () =>
    expect(prescriptionSchema.safeParse({ ...values, od: { ...rx.od, add: 4.25 } }).success).toBe(
      false,
    ));
  it("requires quarter-dioptre increments", () =>
    expect(
      prescriptionSchema.safeParse({ ...values, od: { ...rx.od, sphere: -2.1 } }).success,
    ).toBe(false));
  it("rejects non-finite prescription input", () =>
    expect(prescriptionSchema.safeParse({ ...values, od: { ...rx.od, sphere: NaN } }).success).toBe(
      false,
    ));
  it("bounds size and distance and user-selected scale", () => {
    expect(deviceSchema.safeParse({ ...ios, screenInches: 101 }).success).toBe(false);
    expect(deviceSchema.safeParse({ ...ios, viewingDistanceCm: 9 }).success).toBe(false);
    expect(deviceSchema.safeParse({ ...ios, scaleCorrected: 5 }).success).toBe(false);
  });
});
