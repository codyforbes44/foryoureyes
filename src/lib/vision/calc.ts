// Pure calculation: prescription + device + distance + correction in, list of settings out.
// No I/O and no framework imports, so every rule here can be unit tested.

import {
  ANDROID_BASE_SP,
  ANDROID_DISPLAY_STEPS,
  ANDROID_DP_PER_INCH,
  ANDROID_FONT_STEPS,
  DEVICE_DEFAULTS,
  IOS_DEFAULT_BODY_PT,
  IOS_DISPLAY_ZOOM_SCALE,
  IOS_PHONE_PT_PER_INCH,
  IOS_TABLET_PT_PER_INCH,
  IOS_TEXT_STEPS,
  MAC_BASE_PT,
  MAC_RESOLUTION_STEPS,
  MAC_TEXT_SIZES_PT,
  MAC_TEXT_SIZE_DEFAULT_PT,
  WINDOWS_BASE_PX,
  WINDOWS_MIN_EFFECTIVE_WIDTH,
  WINDOWS_SCALE_STEPS,
  WINDOWS_TEXT_SIZE_MAX,
  WINDOWS_TEXT_SIZE_MIN,
} from "./device-scales";
import type { DeviceInput, Eye, Prescription, Setting, SettingsResult } from "./types";

const MM_PER_INCH = 25.4;
/** A letter must be this many times larger than the smallest one the eye can resolve to read comfortably. */
const ACUITY_RESERVE = 2.3;
/** x-height as a share of the font's em size for typical screen fonts. */
const X_HEIGHT_RATIO = 0.52;
/** A step this close to the target counts as reaching it. */
const STEP_TOLERANCE = 0.97;
/** Beyond this much screen magnifier, reading stops being practical. */
const MAX_PRACTICAL_ZOOM = 2;
/** Text for someone wearing a reading addition is sized up by this factor. */
const ADD_COMFORT_FACTOR = 1.25;

const round = (n: number, places = 2) => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

/** Focusing range left in the eye, in dioptres, estimated from the reading addition. */
export function accommodationAmplitude(add: number): number {
  if (add <= 0) return 6;
  return Math.max(0, 5 - 2 * add);
}

/**
 * Blur of one uncorrected eye looking at a screen, in dioptres.
 * Each meridian needs (its power + 1/distance) of focusing; the eye can supply between 0 and its amplitude.
 */
export function eyeBlur(eye: Eye, distanceCm: number): number {
  const demand = 100 / distanceCm;
  const need1 = eye.sphere + demand;
  const need2 = eye.sphere + eye.cylinder + demand;
  const amplitude = accommodationAmplitude(eye.add);
  const focus = Math.min(amplitude, Math.max(0, (need1 + need2) / 2));
  return round(Math.max(Math.abs(need1 - focus), Math.abs(need2 - focus)), 3);
}

/** Smallest detail the eye resolves, in arcminutes (1 is 20/20), for a given blur in dioptres. */
export function resolutionFromBlur(blur: number): number {
  return 1 + 2.5 * blur + 0.75 * blur * blur;
}

/** Em height in millimetres that text needs for comfortable reading at a distance. */
export function requiredEmMm(resolutionArcmin: number, distanceCm: number): number {
  const xHeightArcmin = 5 * resolutionArcmin * ACUITY_RESERVE;
  const radians = (xHeightArcmin / 60) * (Math.PI / 180);
  return (distanceCm * 10 * Math.tan(radians)) / X_HEIGHT_RATIO;
}

/** Smallest detail resolved with both eyes open: the better eye decides. */
export function viewingResolution(rx: Prescription, distanceCm: number, corrected: boolean): number {
  if (corrected) {
    return Math.max(rx.od.add, rx.os.add) > 0 ? ADD_COMFORT_FACTOR : 1;
  }
  return resolutionFromBlur(Math.min(eyeBlur(rx.od, distanceCm), eyeBlur(rx.os, distanceCm)));
}

/** Em height in millimetres of the device's default text. */
export function defaultEmMm(device: DeviceInput): number {
  switch (device.type) {
    case "ios": {
      const perInch = device.screenInches >= 7 ? IOS_TABLET_PT_PER_INCH : IOS_PHONE_PT_PER_INCH;
      return (IOS_DEFAULT_BODY_PT / perInch) * MM_PER_INCH;
    }
    case "android":
      return (ANDROID_BASE_SP / ANDROID_DP_PER_INCH) * MM_PER_INCH;
    case "windows":
      return (WINDOWS_BASE_PX / pixelsPerInch(device)) * MM_PER_INCH;
    case "mac": {
      const ppi = pixelsPerInch(device);
      const backing = ppi > 150 ? 2 : 1;
      return (MAC_BASE_PT / (ppi / backing)) * MM_PER_INCH;
    }
  }
}

export function pixelsPerInch(device: DeviceInput): number {
  const w = device.resolutionWidth ?? 1920;
  const h = device.resolutionHeight ?? 1080;
  return Math.sqrt(w * w + h * h) / device.screenInches;
}

/** Text enlargement needed over the device default. Never below 1: the default is the floor. */
export function magnificationNeeded(rx: Prescription, device: DeviceInput, corrected: boolean): number {
  const needed = requiredEmMm(
    viewingResolution(rx, device.viewingDistanceCm, corrected),
    device.viewingDistanceCm,
  );
  return Math.max(1, needed / defaultEmMm(device));
}

/** Index of the smallest step that reaches the target, or the last step when none does. */
export function pickStep(scales: number[], target: number): number {
  const i = scales.findIndex((s) => s >= target * STEP_TOLERANCE);
  return i === -1 ? scales.length - 1 : i;
}

/** Distance, within the device's usual range, that needs the least text enlargement. */
export function bestDistanceCm(rx: Prescription, device: DeviceInput, corrected: boolean): number {
  const { minDistanceCm, maxDistanceCm } = DEVICE_DEFAULTS[device.type];
  let best = device.viewingDistanceCm;
  let bestNeed = magnificationNeeded(rx, device, corrected);
  for (let d = minDistanceCm; d <= maxDistanceCm; d += 5) {
    const need = magnificationNeeded(rx, { ...device, viewingDistanceCm: d }, corrected);
    if (need < bestNeed * 0.9) {
      best = d;
      bestNeed = need;
    }
  }
  return best;
}

type TextPlan = { settings: Setting[]; achieved: number };

function zoomLevel(residual: number): number {
  return Math.ceil(residual * 4) / 4;
}

function iosText(need: number, isTablet: boolean): TextPlan {
  const scales = IOS_TEXT_STEPS.map((s) => s.pt / IOS_DEFAULT_BODY_PT);
  let i = pickStep(scales, need);
  let step = IOS_TEXT_STEPS[i]!;
  // Past the standard slider, enlarge the whole display first so less of the size comes from text alone.
  const displayZoom = step.larger;
  if (displayZoom) {
    i = pickStep(scales, need / IOS_DISPLAY_ZOOM_SCALE);
    step = IOS_TEXT_STEPS[i]!;
  }
  const achieved = scales[i]! * (displayZoom ? IOS_DISPLAY_ZOOM_SCALE : 1);
  return {
    achieved,
    settings: [
      {
        id: "text-size",
        name: "Text Size",
        value: `${step.pt} pt body text: slider at ${step.label}`,
        path: step.larger
          ? "Settings › Accessibility › Display & Text Size › Larger Text, then turn on Larger Accessibility Sizes"
          : "Settings › Display & Brightness › Text Size",
        reason: `Text needs to be ${round(need, 2)}× the standard size to be read comfortably at this distance.`,
      },
      {
        id: "display-zoom",
        name: "Display Zoom",
        value: displayZoom ? "Larger Text" : "Default",
        path: `Settings › Display & Brightness › Display Zoom${isTablet ? " (on iPads that offer it)" : ""}`,
        reason: displayZoom
          ? "Enlarges buttons and icons along with text, so the text slider does not have to do all the work."
          : "The text slider alone reaches the size you need.",
      },
    ],
  };
}

function androidText(need: number): TextPlan {
  const fi = pickStep(
    ANDROID_FONT_STEPS.map((s) => s.scale),
    need,
  );
  const font = ANDROID_FONT_STEPS[fi]!;
  const rest = need / font.scale;
  const di =
    rest * STEP_TOLERANCE > 1
      ? pickStep(
          ANDROID_DISPLAY_STEPS.map((s) => s.scale),
          rest,
        )
      : 0;
  const display = ANDROID_DISPLAY_STEPS[di]!;
  return {
    achieved: font.scale * display.scale,
    settings: [
      {
        id: "font-size",
        name: "Font size",
        value: font.label,
        path: "Settings › Display › Display size and text › Font size",
        reason: `Text needs to be ${round(need, 2)}× the standard size to be read comfortably at this distance.`,
      },
      {
        id: "display-size",
        name: "Display size",
        value: display.label,
        path: "Settings › Display › Display size and text › Display size",
        reason:
          di > 0
            ? "The largest font size is not enough on its own, so everything on screen is enlarged too."
            : "Font size alone reaches the size you need.",
      },
    ],
  };
}

function windowsText(need: number, device: DeviceInput): TextPlan {
  const width = device.resolutionWidth ?? 1920;
  const allowed = WINDOWS_SCALE_STEPS.filter((s) => width / (s / 100) >= WINDOWS_MIN_EFFECTIVE_WIDTH);
  const scales = (allowed.length > 0 ? allowed : [100]).map((s) => s / 100);
  const scale = scales[pickStep(scales, need)]!;
  const rest = need / scale;
  const textPct =
    rest * STEP_TOLERANCE > 1
      ? Math.min(WINDOWS_TEXT_SIZE_MAX, Math.max(WINDOWS_TEXT_SIZE_MIN, Math.ceil((rest * 100) / 5) * 5))
      : 100;
  return {
    achieved: scale * (textPct / 100),
    settings: [
      {
        id: "scale",
        name: "Scale",
        value: `${Math.round(scale * 100)}%`,
        path: "Settings › System › Display › Scale",
        reason: `Text needs to be ${round(need, 2)}× its size at 100% scale to be read comfortably at this distance.`,
      },
      {
        id: "text-size",
        name: "Text size",
        value: `${textPct}%`,
        path: "Settings › Accessibility › Text size",
        reason:
          textPct > 100
            ? "Scale is as high as this screen allows without crowding, so text alone is enlarged further."
            : "Scale alone reaches the size you need.",
      },
    ],
  };
}

function macText(need: number): TextPlan {
  const ri = pickStep(
    MAC_RESOLUTION_STEPS.map((s) => s.scale),
    need,
  );
  const res = MAC_RESOLUTION_STEPS[ri]!;
  const rest = need / res.scale;
  const sizeScales = MAC_TEXT_SIZES_PT.map((p) => p / MAC_TEXT_SIZE_DEFAULT_PT);
  const ti = rest * STEP_TOLERANCE > 1 ? pickStep(sizeScales, rest) : 0;
  const pt = MAC_TEXT_SIZES_PT[ti]!;
  return {
    achieved: res.scale * sizeScales[ti]!,
    settings: [
      {
        id: "resolution",
        name: "Display resolution",
        value: res.label,
        path: "System Settings › Displays › choose from the row of size previews",
        reason: `Text needs to be ${round(need, 2)}× the standard size to be read comfortably at this distance.`,
      },
      {
        id: "text-size",
        name: "Text size",
        value: `${pt} pt${ti === 0 ? " (default)" : ""}`,
        path: "System Settings › Accessibility › Display › Text size",
        reason:
          ti > 0
            ? "The Larger Text resolution is not enough on its own, so text in supported apps is enlarged too."
            : "The display resolution alone reaches the size you need.",
      },
    ],
  };
}

const PATHS = {
  ios: {
    bold: ["Bold Text", "Settings › Accessibility › Display & Text Size › Bold Text"],
    contrast: ["Increase Contrast", "Settings › Accessibility › Display & Text Size › Increase Contrast"],
    transparency: [
      "Reduce Transparency",
      "Settings › Accessibility › Display & Text Size › Reduce Transparency",
    ],
    night: ["Night Shift", "Settings › Display & Brightness › Night Shift"],
    appearance: ["Appearance", "Settings › Display & Brightness › Appearance"],
    brightness: ["Auto-Brightness and True Tone", "Settings › Accessibility › Display & Text Size › Auto-Brightness, and Settings › Display & Brightness › True Tone"],
    motion: ["Reduce Motion", "Settings › Accessibility › Motion › Reduce Motion"],
    zoom: ["Zoom", "Settings › Accessibility › Zoom"],
  },
  android: {
    bold: ["Bold text", "Settings › Display › Display size and text › Bold text"],
    contrast: ["High contrast text", "Settings › Display › Display size and text › High contrast text"],
    transparency: null,
    night: ["Night Light (Eye Comfort Shield on Samsung)", "Settings › Display › Night Light"],
    appearance: ["Dark theme", "Settings › Display › Dark theme"],
    brightness: ["Adaptive brightness", "Settings › Display › Adaptive brightness"],
    motion: ["Remove animations", "Settings › Accessibility › Colour and motion › Remove animations"],
    zoom: ["Magnification", "Settings › Accessibility › Magnification"],
  },
  windows: {
    bold: ["ClearType text", "Search for “Adjust ClearType text” and run the tuner"],
    contrast: ["Contrast themes", "Settings › Accessibility › Contrast themes"],
    transparency: ["Transparency effects", "Settings › Accessibility › Visual effects › Transparency effects"],
    night: ["Night light", "Settings › System › Display › Night light"],
    appearance: ["Choose your mode", "Settings › Personalisation › Colours › Choose your mode"],
    brightness: ["Brightness", "Settings › System › Display › Brightness"],
    motion: ["Animation effects", "Settings › Accessibility › Visual effects › Animation effects"],
    zoom: ["Magnifier", "Settings › Accessibility › Magnifier (Windows key and + to start)"],
  },
  mac: {
    bold: null,
    contrast: ["Increase contrast", "System Settings › Accessibility › Display › Increase contrast"],
    transparency: ["Reduce transparency", "System Settings › Accessibility › Display › Reduce transparency"],
    night: ["Night Shift", "System Settings › Displays › Night Shift"],
    appearance: ["Appearance", "System Settings › Appearance"],
    brightness: ["Automatically adjust brightness and True Tone", "System Settings › Displays"],
    motion: ["Reduce motion", "System Settings › Accessibility › Display › Reduce motion"],
    zoom: ["Zoom", "System Settings › Accessibility › Zoom"],
  },
} as const;

/** The full list of settings for a prescription on a device. */
export function computeSettings(rx: Prescription, device: DeviceInput, corrected: boolean): SettingsResult {
  const distance = device.viewingDistanceCm;
  const blur = corrected ? 0 : Math.min(eyeBlur(rx.od, distance), eyeBlur(rx.os, distance));
  const resolution = viewingResolution(rx, distance, corrected);
  const emMm = requiredEmMm(resolution, distance);
  const need = magnificationNeeded(rx, device, corrected);

  const plan =
    device.type === "ios"
      ? iosText(need, device.screenInches >= 7)
      : device.type === "android"
        ? androidText(need)
        : device.type === "windows"
          ? windowsText(need, device)
          : macText(need);

  const residual = need / plan.achieved;
  const needsZoom = residual * STEP_TOLERANCE > 1;
  const zoom = needsZoom ? zoomLevel(residual) : 1;
  const readable = zoom <= MAX_PRACTICAL_ZOOM;

  const maxCyl = Math.max(Math.abs(rx.od.cylinder), Math.abs(rx.os.cylinder));
  const maxAdd = Math.max(rx.od.add, rx.os.add);
  const astigmatic = maxCyl >= 0.75;
  const wantBold = astigmatic || blur > 0 || maxAdd > 0;
  const wantContrast = maxCyl >= 1.5 || blur >= 1;
  const wantReduceMotion = needsZoom || (corrected && maxAdd > 0);

  const p = PATHS[device.type];
  const settings: Setting[] = [...plan.settings];

  if (p.bold) {
    settings.push(
      device.type === "windows"
        ? {
            id: "bold",
            name: p.bold[0],
            value: "On, and run the tuner once choosing the darkest, sharpest sample each time",
            path: p.bold[1],
            reason: "Tunes letter edges to your screen so strokes look crisper.",
          }
        : {
            id: "bold",
            name: p.bold[0],
            value: wantBold ? "On" : "Off",
            path: p.bold[1],
            reason: wantBold
              ? astigmatic
                ? "Thicker strokes stay legible when astigmatism smears fine lines."
                : "Thicker strokes hold up better against blur."
              : "Standard weight is clear enough for this prescription.",
          },
    );
  }

  settings.push({
    id: "contrast",
    name: p.contrast[0],
    value:
      device.type === "windows"
        ? wantContrast
          ? "Night sky or Desert"
          : "None"
        : wantContrast
          ? "On"
          : "Off",
    path: p.contrast[1],
    reason: wantContrast
      ? "Stronger contrast between text and background offsets the contrast lost to blur or astigmatism."
      : "Standard contrast is enough for this prescription.",
  });

  if (p.transparency) {
    settings.push({
      id: "transparency",
      name: p.transparency[0],
      value: device.type === "windows" ? (wantContrast ? "Off" : "On") : wantContrast ? "On" : "Off",
      path: p.transparency[1],
      reason: wantContrast
        ? "Solid backgrounds behind text keep it from washing out."
        : "See-through panels are fine at this level of clarity.",
    });
  }

  settings.push({
    id: "appearance",
    name: p.appearance[0],
    value:
      device.type === "android"
        ? astigmatic
          ? "Off"
          : "On a schedule, sunset to sunrise"
        : astigmatic
          ? "Light"
          : device.type === "windows"
            ? "Light by day, Dark in the evening"
            : "Automatic",
    path: p.appearance[1],
    reason: astigmatic
      ? "With astigmatism, light text on a dark background tends to glow and smear; dark text on light stays sharper."
      : "Light by day and dark at night keeps the screen close to the brightness of the room.",
  });

  settings.push({
    id: "brightness",
    name: p.brightness[0],
    value: device.type === "windows" ? "Match the room: a white page should look like paper, not a lamp" : "On",
    path: p.brightness[1],
    reason: "A screen much brighter or dimmer than the room makes the pupil work harder and blur more noticeable.",
  });

  settings.push({
    id: "night",
    name: p.night[0],
    value: "On, sunset to sunrise, warmth at the middle of the slider",
    path: p.night[1],
    reason: "Warmer evening colours are easier on tired eyes without tinting text enough to lower contrast.",
  });

  settings.push({
    id: "motion",
    name: p.motion[0],
    value: device.type === "windows" ? (wantReduceMotion ? "Off" : "On") : wantReduceMotion ? "On" : "Off",
    path: p.motion[1],
    reason: wantReduceMotion
      ? needsZoom
        ? "Animations are disorienting when the screen is magnified."
        : "Sliding animations can swim when seen through progressive or reading lenses."
      : "Animations are comfortable at this level of clarity.",
  });

  settings.push({
    id: "zoom",
    name: p.zoom[0],
    value: needsZoom ? `On at ${zoom}×` : "Off",
    path: p.zoom[1],
    reason: needsZoom
      ? "The largest text settings still fall short, so the screen magnifier covers the rest."
      : "Text settings reach the size you need without a magnifier.",
  });

  const best = bestDistanceCm(rx, device, corrected);
  const suggestedDistanceCm = best !== distance ? best : null;

  let warning: string | null = null;
  if (!readable) {
    warning =
      `At ${distance} cm without correction, text would need ${round(need, 1)}× enlargement, more than this screen can give while staying practical to read.` +
      (suggestedDistanceCm
        ? ` Holding the screen at about ${suggestedDistanceCm} cm needs far less.`
        : "") +
      " Wearing your glasses or contacts is the better option here.";
  }

  const notes: string[] = [];
  if (readable && suggestedDistanceCm) {
    notes.push(`At about ${suggestedDistanceCm} cm you would need noticeably smaller text than at ${distance} cm.`);
  }
  if (corrected && maxAdd > 0) {
    notes.push(
      `With reading-only glasses, text is sharpest at about ${Math.round(100 / maxAdd)} cm. With progressive lenses, look through the middle or lower part of the lens and tilt the screen up slightly.`,
    );
  }
  if (!corrected && blur === 0) {
    notes.push("At this distance your eyes focus on the screen without correction, so standard sizes apply.");
  }

  return {
    settings,
    readable,
    warning,
    notes,
    blurDioptres: round(blur, 2),
    magnificationNeeded: round(need, 2),
    requiredEmMm: round(emMm, 2),
    suggestedDistanceCm,
  };
}
