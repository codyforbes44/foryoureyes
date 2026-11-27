import { describe, expect, it } from "vitest";

import { computeSettings, pickStep, selectedScale } from "./calc";
import {
  ANDROID_DISPLAY_STEPS,
  ANDROID_FONT_STEPS,
  MAC_RESOLUTION_STEPS,
  MAC_TEXT_SIZE_DEFAULT_PT,
  WINDOWS_MIN_EFFECTIVE_WIDTH,
} from "./device-scales";
import type { DeviceInput, DeviceType, Prescription, Setting, SettingsResult } from "./types";

const plainEye = { sphere: -2, cylinder: 0, axis: 0, add: 0 };
const rx: Prescription = { od: plainEye, os: plainEye };

function device(type: DeviceType, scale: number, extra: Partial<DeviceInput> = {}): DeviceInput {
  return {
    type,
    screenInches: 6.1,
    viewingDistanceCm: 40,
    scaleCorrected: scale,
    scaleUncorrected: scale,
    ...extra,
  };
}

function setting(result: SettingsResult, id: string): Setting {
  const found = result.settings.find((s) => s.id === id);
  if (!found) throw new Error(`Setting "${id}" is missing`);
  return found;
}

function firstNumber(text: string): number {
  const match = /\d+(\.\d+)?/.exec(text);
  if (!match) throw new Error(`No number in "${text}"`);
  return Number(match[0]);
}

function stepScale(steps: { label: string; scale: number }[], label: string): number {
  const step = steps.find((s) => s.label === label);
  if (!step) throw new Error(`No step labelled "${label}"`);
  return step.scale;
}

describe("pickStep", () => {
  it("returns the first step greater than or equal to the target", () => {
    expect(pickStep([1, 1.5, 2], 1)).toBe(0);
    expect(pickStep([1, 1.5, 2], 1.2)).toBe(1);
    expect(pickStep([1, 1.5, 2], 1.5)).toBe(1);
    expect(pickStep([1, 1.5, 2], 1.6)).toBe(2);
  });

  it("clamps to the last step when the target exceeds every step", () => {
    expect(pickStep([1, 1.5, 2], 4)).toBe(2);
  });
});

describe("selectedScale", () => {
  const base: DeviceInput = {
    type: "ios",
    screenInches: 6.1,
    viewingDistanceCm: 40,
    scaleCorrected: 1.25,
    scaleUncorrected: 2.5,
  };

  it("uses scaleCorrected when correction is worn", () => {
    expect(selectedScale(base, true)).toBe(1.25);
  });

  it("uses scaleUncorrected when correction is not worn", () => {
    expect(selectedScale(base, false)).toBe(2.5);
  });

  it("defaults to 1 when the preference is missing", () => {
    const bare: DeviceInput = { type: "ios", screenInches: 6.1, viewingDistanceCm: 40 };
    expect(selectedScale(bare, true)).toBe(1);
    expect(selectedScale(bare, false)).toBe(1);
  });

  it("clamps into the 1 to 4 range", () => {
    expect(selectedScale({ ...base, scaleCorrected: 0.5 }, true)).toBe(1);
    expect(selectedScale({ ...base, scaleCorrected: 9 }, true)).toBe(4);
    expect(selectedScale({ ...base, scaleUncorrected: 4 }, false)).toBe(4);
  });
});

describe("iOS text settings", () => {
  it("selects the default 17pt step with Larger Accessibility Sizes off at 1x", () => {
    const result = computeSettings(rx, device("ios", 1), true);
    expect(setting(result, "text-size").value).toContain("17 pt");
    expect(setting(result, "text-size").path).toBe("Settings › Display & Brightness › Text Size");
    expect(setting(result, "larger-text").value).toBe("Off");
  });

  it("selects an accessibility step with Larger Text on at 3x", () => {
    const result = computeSettings(rx, device("ios", 3), true);
    const text = setting(result, "text-size");
    expect(firstNumber(text.value)).toBeGreaterThan(23);
    expect(text.value).toContain("Larger Accessibility Sizes on");
    expect(text.path).toBe("Settings › Accessibility › Display & Text Size › Larger Text");
    expect(setting(result, "larger-text").value).toBe("On");
  });
});

describe("Android text settings", () => {
  it.each([1, 1.5, 2])("achieves at least the requested %sx scale", (scale) => {
    const result = computeSettings(rx, device("android", scale), true);
    const font = stepScale(
      ANDROID_FONT_STEPS,
      setting(result, "font-size").value.replace(/^About /, ""),
    );
    const display = stepScale(ANDROID_DISPLAY_STEPS, setting(result, "display-size").value);
    expect(font * display).toBeGreaterThanOrEqual(scale);
    expect(result.withinTextControls).toBe(true);
  });
});

describe("Windows text settings", () => {
  it.each([1, 1.25, 1.5, 2, 3, 4])(
    "keeps a 1920-wide display usable and text size in range at %sx",
    (scale) => {
      const result = computeSettings(
        rx,
        device("windows", scale, { resolutionWidth: 1920, resolutionHeight: 1080 }),
        true,
      );
      const scalePct = firstNumber(setting(result, "scale").value);
      const textPct = firstNumber(setting(result, "text-size").value);
      expect(1920 / (scalePct / 100)).toBeGreaterThanOrEqual(WINDOWS_MIN_EFFECTIVE_WIDTH);
      expect(textPct).toBeGreaterThanOrEqual(100);
      expect(textPct).toBeLessThanOrEqual(225);
    },
  );
});

describe("Mac text settings", () => {
  it.each([1, 1.5, 2, 3, 4])(
    "achieves at least the requested %sx scale or flags that zoom is needed",
    (scale) => {
      const result = computeSettings(rx, device("mac", scale), true);
      const resolution = stepScale(MAC_RESOLUTION_STEPS, setting(result, "resolution").value);
      const pt = firstNumber(setting(result, "text-size").value);
      const achieved = (resolution * pt) / MAC_TEXT_SIZE_DEFAULT_PT;
      if (achieved >= scale) {
        expect(result.withinTextControls).toBe(true);
      } else {
        expect(result.withinTextControls).toBe(false);
        expect(setting(result, "zoom").value).toContain("additional zoom");
      }
    },
  );
});

describe("bold text", () => {
  const withCylinder = { ...plainEye, cylinder: -1, axis: 90 };

  it("says On without correction when the right eye has cylinder", () => {
    const result = computeSettings({ od: withCylinder, os: plainEye }, device("ios", 1), false);
    expect(setting(result, "bold").value).toMatch(/^On\b/);
  });

  it("says On without correction when only the left eye has cylinder", () => {
    const result = computeSettings({ od: plainEye, os: withCylinder }, device("android", 1), false);
    expect(setting(result, "bold").value).toMatch(/^On\b/);
  });

  it("is presented as optional when correction is worn", () => {
    const result = computeSettings({ od: withCylinder, os: withCylinder }, device("ios", 1), true);
    expect(setting(result, "bold").value).toMatch(/^Optional\b/);
  });
});

describe("warnings", () => {
  it("carries the uncorrected warning without correction", () => {
    const result = computeSettings(rx, device("ios", 1), false);
    expect(result.warning).toContain("Without glasses or contacts");
  });

  it("has no warning when correction is worn and the size fits the text controls", () => {
    const result = computeSettings(rx, device("ios", 1), true);
    expect(result.warning).toBeNull();
    expect(result.withinTextControls).toBe(true);
    expect(setting(result, "zoom").value).toBe("Off to start");
  });

  it("flags a size beyond the text controls and suggests additional zoom", () => {
    const result = computeSettings(rx, device("ios", 4), true);
    expect(result.withinTextControls).toBe(false);
    expect(setting(result, "zoom").value).toMatch(/^Try \d+(\.\d+)?× additional zoom$/);
    expect(result.warning).toContain("exceeds the estimated text controls");
  });
});

describe("notes", () => {
  const readingNote = (result: SettingsResult) =>
    result.notes.some((note) => note.includes("reading addition"));

  it("adds the reading-addition note when the prescription has an add", () => {
    const withAdd = { od: { ...plainEye, add: 1.5 }, os: plainEye };
    expect(readingNote(computeSettings(withAdd, device("ios", 1), true))).toBe(true);
  });

  it("omits the reading-addition note with correction worn and no add", () => {
    expect(readingNote(computeSettings(rx, device("ios", 1), true))).toBe(false);
  });
});
