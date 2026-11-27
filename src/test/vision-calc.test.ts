import { describe, expect, it } from "vitest";

import {
  computeSettings,
  eyeBlur,
  magnificationNeeded,
  pickStep,
  requiredEmMm,
  resolutionFromBlur,
} from "@/lib/vision/calc";
import type { DeviceInput, Eye, Prescription } from "@/lib/vision/types";

const eye = (sphere: number, cylinder = 0, add = 0): Eye => ({ sphere, cylinder, axis: 90, add });
const both = (e: Eye): Prescription => ({ od: e, os: e });
const iphone: DeviceInput = { type: "ios", screenInches: 6.1, viewingDistanceCm: 40 };
const value = (r: ReturnType<typeof computeSettings>, id: string) =>
  r.settings.find((s) => s.id === id)?.value;

describe("sphere to blur", () => {
  it("a -3.00 eye sees a screen inside its 33 cm far point without blur", () => {
    expect(eyeBlur(eye(-3), 30)).toBe(0);
  });

  it("a -3.00 eye is 0.5 D out of focus at 40 cm", () => {
    expect(eyeBlur(eye(-3), 40)).toBeCloseTo(0.5, 3);
  });

  it("an eye with no prescription and no reading add focuses at 40 cm", () => {
    expect(eyeBlur(eye(0), 40)).toBe(0);
  });

  it("a +2.50 reading add leaves 2.5 D of blur at 40 cm without glasses", () => {
    expect(eyeBlur(eye(0, 0, 2.5), 40)).toBeCloseTo(2.5, 3);
  });

  it("uncorrected astigmatism leaves half the cylinder as blur", () => {
    expect(eyeBlur(eye(0, -2), 40)).toBeCloseTo(1, 3);
  });
});

describe("blur to minimum letter size", () => {
  it("no blur resolves 1 arcminute and more blur resolves less", () => {
    expect(resolutionFromBlur(0)).toBe(1);
    expect(resolutionFromBlur(2)).toBeGreaterThan(resolutionFromBlur(1));
  });

  it("a sharp eye at 40 cm needs text about 2.6 mm tall", () => {
    expect(requiredEmMm(1, 40)).toBeCloseTo(2.57, 1);
  });

  it("required size grows in step with distance", () => {
    expect(requiredEmMm(1, 80)).toBeCloseTo(2 * requiredEmMm(1, 40), 2);
  });
});

describe("letter size to device steps", () => {
  it("picks the smallest step that reaches the target", () => {
    expect(pickStep([1, 1.15, 1.3, 1.5], 1.2)).toBe(2);
    expect(pickStep([1, 1.15, 1.3, 1.5], 9)).toBe(3);
  });

  it("keeps iPhone text at the default with glasses on at 40 cm", () => {
    const r = computeSettings(both(eye(-3)), iphone, true);
    expect(value(r, "text-size")).toContain("17 pt");
    expect(value(r, "display-zoom")).toBe("Default");
    expect(value(r, "zoom")).toBe("Off");
    expect(r.readable).toBe(true);
  });

  it("enlarges iPhone text for -3.00 without glasses at 40 cm", () => {
    const r = computeSettings(both(eye(-3)), iphone, false);
    expect(r.magnificationNeeded).toBeGreaterThan(2);
    expect(value(r, "text-size")).not.toContain("17 pt");
    expect(value(r, "display-zoom")).toBe("Larger Text");
    expect(r.readable).toBe(true);
  });

  it("gives larger text to someone wearing a reading addition", () => {
    const plain = magnificationNeeded(both(eye(-1)), iphone, true);
    const withAdd = magnificationNeeded(both(eye(-1, 0, 2)), iphone, true);
    expect(withAdd).toBeGreaterThan(plain);
  });

  it("raises Windows scale on a dense screen", () => {
    const pc: DeviceInput = {
      type: "windows",
      screenInches: 27,
      viewingDistanceCm: 65,
      resolutionWidth: 3840,
      resolutionHeight: 2160,
    };
    const r = computeSettings(both(eye(0)), pc, true);
    expect(value(r, "scale")).toBe("200%");
  });

  it("uses the better eye", () => {
    const r = computeSettings({ od: eye(-6), os: eye(-2.5) }, iphone, false);
    expect(r.blurDioptres).toBe(0);
  });

  it("turns on bold text and light appearance for astigmatism", () => {
    const r = computeSettings(both(eye(-1, -1.5)), iphone, true);
    expect(value(r, "bold")).toBe("On");
    expect(value(r, "appearance")).toBe("Light");
  });
});

describe("not readable at this distance", () => {
  it("flags -8.00 without glasses at 40 cm and suggests a closer distance", () => {
    const r = computeSettings(both(eye(-8)), iphone, false);
    expect(r.readable).toBe(false);
    expect(r.warning).toContain("40 cm");
    expect(r.suggestedDistanceCm).toBe(20);
  });

  it("does not flag the same prescription with glasses on", () => {
    const r = computeSettings(both(eye(-8)), iphone, true);
    expect(r.readable).toBe(true);
    expect(r.warning).toBeNull();
  });
});
