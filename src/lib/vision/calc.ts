/**
 * Maps personally chosen text sizes to approximate platform settings.
 * A lens prescription does not measure visual acuity, accommodation, pupil size,
 * ambient light or device font metrics. Never infer them or claim that a screen
 * can correct refractive error. Numeric settings are starting points to try.
 */
import {
  ANDROID_FONT_STEPS,
  ANDROID_DISPLAY_STEPS,
  IOS_TEXT_STEPS,
  IOS_DEFAULT_BODY_PT,
  WINDOWS_SCALE_STEPS,
  WINDOWS_MIN_EFFECTIVE_WIDTH,
  MAC_RESOLUTION_STEPS,
  MAC_TEXT_SIZES_PT,
  MAC_TEXT_SIZE_DEFAULT_PT,
} from "./device-scales";
import type { DeviceInput, Prescription, SettingsResult, Setting } from "./types";

export function pickStep(scales: number[], target: number): number {
  const i = scales.findIndex((s) => s >= target);
  return i < 0 ? Math.max(0, scales.length - 1) : i;
}

export function selectedScale(device: DeviceInput, corrected: boolean): number {
  const value = (corrected ? device.scaleCorrected : device.scaleUncorrected) ?? 1;
  return Number.isFinite(value) ? Math.min(4, Math.max(1, value)) : 1;
}

function textPlan(device: DeviceInput, scale: number): { settings: Setting[]; achieved: number } {
  const reason = `Starting point for your selected ${scale}× text size. Actual font sizes vary by app and operating-system version.`;
  if (device.type === "ios") {
    const step =
      IOS_TEXT_STEPS[
        pickStep(
          IOS_TEXT_STEPS.map((s) => s.pt / IOS_DEFAULT_BODY_PT),
          scale,
        )
      ];
    if (!step) throw new Error("No iOS text sizes configured");
    return {
      achieved: step.pt / IOS_DEFAULT_BODY_PT,
      settings: [
        {
          id: "text-size",
          name: "Text Size",
          value: `${step.pt} pt body text · ${step.label}`,
          path: step.larger
            ? "Settings › Accessibility › Display & Text Size › Larger Text"
            : "Settings › Display & Brightness › Text Size",
          reason,
        },
        {
          id: "larger-text",
          name: "Larger Accessibility Sizes",
          value: step.larger ? "On" : "Off",
          path: "Settings › Accessibility › Display & Text Size › Larger Text",
          reason: "Enables the extended text slider in apps that support Dynamic Type.",
        },
        {
          id: "display-zoom",
          name: "Display Zoom",
          value: scale > 1.5 ? "Larger Text, if available" : "Default",
          path: "Settings › Display & Brightness › Display Zoom",
          reason:
            "Optional enlargement of buttons and icons. Available choices depend on the device model.",
        },
      ],
    };
  }
  if (device.type === "android") {
    const font =
      ANDROID_FONT_STEPS[
        pickStep(
          ANDROID_FONT_STEPS.map((s) => s.scale),
          scale,
        )
      ];
    if (!font) throw new Error("No Android text sizes configured");
    const display =
      ANDROID_DISPLAY_STEPS[
        pickStep(
          ANDROID_DISPLAY_STEPS.map((s) => s.scale),
          scale / font.scale,
        )
      ];
    if (!display) throw new Error("No Android display sizes configured");
    return {
      achieved: font.scale * display.scale,
      settings: [
        {
          id: "font-size",
          name: "Font size",
          value: `About ${font.label}`,
          path: "Settings › Display › Display size and text › Font size",
          reason,
        },
        {
          id: "display-size",
          name: "Display size",
          value: display.label,
          path: "Settings › Display › Display size and text › Display size",
          reason:
            "Approximate Android slider position; manufacturers offer different scales and font behavior.",
        },
      ],
    };
  }
  if (device.type === "windows") {
    const allowed = WINDOWS_SCALE_STEPS.filter(
      (s) => (device.resolutionWidth ?? 1920) / (s / 100) >= WINDOWS_MIN_EFFECTIVE_WIDTH,
    );
    const scaleSteps = allowed.length ? allowed : [100];
    const pct =
      scaleSteps[
        pickStep(
          scaleSteps.map((s) => s / 100),
          scale,
        )
      ] ?? 100;
    const textPct = Math.min(225, Math.max(100, Math.ceil((scale / (pct / 100)) * 20) * 5));
    return {
      achieved: (pct / 100) * (textPct / 100),
      settings: [
        {
          id: "scale",
          name: "Scale",
          value: `${pct}%`,
          path: "Settings › System › Display › Scale",
          reason: `Starting at 100% scale, this approaches your ${scale}× size preference while retaining desktop space. Compare with Windows’ Recommended setting.`,
        },
        {
          id: "text-size",
          name: "Text size",
          value: `${textPct}%`,
          path: "Settings › Accessibility › Text size",
          reason:
            "Additional text enlargement in supported apps; this is not a prediction of readability.",
        },
        {
          id: "cleartype",
          name: "ClearType",
          value: "On · run the tuner",
          path: "Search Windows for “Adjust ClearType text”",
          reason: "Choose the samples that look clearest to you on this particular screen.",
        },
      ],
    };
  }
  const res =
    MAC_RESOLUTION_STEPS[
      pickStep(
        MAC_RESOLUTION_STEPS.map((s) => s.scale),
        scale,
      )
    ];
  if (!res) throw new Error("No Mac display sizes configured");
  const pt =
    MAC_TEXT_SIZES_PT[
      pickStep(
        MAC_TEXT_SIZES_PT.map((s) => s / MAC_TEXT_SIZE_DEFAULT_PT),
        scale / res.scale,
      )
    ] ?? 11;
  return {
    achieved: (res.scale * pt) / MAC_TEXT_SIZE_DEFAULT_PT,
    settings: [
      {
        id: "resolution",
        name: "Display resolution",
        value: res.label,
        path: "System Settings › Displays",
        reason:
          "An approximate size choice. The available resolutions and their enlargement vary with your Mac and monitor.",
      },
      {
        id: "text-size",
        name: "Text size",
        value: `${pt} pt in supported apps`,
        path: "System Settings › Accessibility › Display › Text size",
        reason,
      },
    ],
  };
}

const PATHS = {
  ios: {
    display: "Settings › Accessibility › Display & Text Size",
    appearance: "Settings › Display & Brightness",
    night: "Settings › Display & Brightness › Night Shift",
    motion: "Settings › Accessibility › Motion",
    zoom: "Settings › Accessibility › Zoom",
  },
  android: {
    display: "Settings › Display › Display size and text",
    appearance: "Settings › Display",
    night: "Settings › Display › Night Light (Eye Comfort Shield on Samsung)",
    motion: "Settings › Accessibility › Colour and motion",
    zoom: "Settings › Accessibility › Magnification",
  },
  windows: {
    display: "Settings › Accessibility",
    appearance: "Settings › Personalisation › Colours",
    night: "Settings › System › Display › Night light",
    motion: "Settings › Accessibility › Visual effects",
    zoom: "Settings › Accessibility › Magnifier",
  },
  mac: {
    display: "System Settings › Accessibility › Display",
    appearance: "System Settings › Appearance",
    night: "System Settings › Displays › Night Shift",
    motion: "System Settings › Accessibility › Display",
    zoom: "System Settings › Accessibility › Zoom",
  },
};

export function computeSettings(
  rx: Prescription,
  device: DeviceInput,
  corrected: boolean,
): SettingsResult {
  const scale = selectedScale(device, corrected);
  const plan = textPlan(device, scale);
  const p = PATHS[device.type];
  const uncorrectedCylinder = !corrected && (rx.od.cylinder !== 0 || rx.os.cylinder !== 0);
  const needsZoom = scale > plan.achieved;
  const settings = [...plan.settings];
  if (device.type === "ios" || device.type === "android")
    settings.push({
      id: "bold",
      name: "Bold Text",
      value: uncorrectedCylinder ? "On · try and compare" : "Optional · compare On and Off",
      path: `${p.display} › Bold Text`,
      reason: uncorrectedCylinder
        ? "Your prescription includes cylinder. Some people prefer heavier strokes; this does not correct astigmatism."
        : "Choose the weight that is clearest to you; prescription strength does not determine it.",
    });
  settings.push(
    {
      id: "contrast",
      name:
        device.type === "windows"
          ? "Contrast themes"
          : device.type === "android"
            ? "High contrast text"
            : "Increase contrast",
      value: "Optional · compare with standard contrast",
      path: device.type === "windows" ? `${p.display} › Contrast themes` : p.display,
      reason: "Contrast preference cannot be calculated from a lens prescription.",
    },
    {
      id: "appearance",
      name: "Appearance",
      value: "Light to start · compare with Dark",
      path: p.appearance,
      reason:
        "Choose for your room and preference. No appearance mode is medically required by your prescription.",
    },
    {
      id: "brightness",
      name: "Brightness",
      value: "Auto/adaptive brightness On, if available",
      path:
        device.type === "mac"
          ? "System Settings › Displays"
          : device.type === "windows"
            ? "Settings › System › Display"
            : device.type === "ios"
              ? "Settings › Display & Brightness"
              : "Settings › Display",
      reason:
        "Adjust to your surroundings and reduce glare; there is no prescription-derived brightness percentage.",
    },
    {
      id: "night",
      name:
        device.type === "windows"
          ? "Night light"
          : device.type === "android"
            ? "Night Light"
            : "Night Shift",
      value: "Optional · sunset to sunrise",
      path: p.night,
      reason:
        "A colour preference, not a treatment for refractive error. Disable for colour-critical work.",
    },
    {
      id: "motion",
      name: device.type === "windows" ? "Animation effects" : "Reduce motion",
      value:
        device.type === "windows" ? "Off if animations bother you" : "On if animations bother you",
      path: p.motion,
      reason: "Optional comfort choice; not determined by sphere, cylinder or axis.",
    },
    {
      id: "zoom",
      name:
        device.type === "windows"
          ? "Magnifier"
          : device.type === "android"
            ? "Magnification"
            : "Zoom",
      value: needsZoom
        ? `Try ${Math.ceil((scale / plan.achieved) * 4) / 4}× additional zoom`
        : "Off to start",
      path: p.zoom,
      reason: needsZoom
        ? "Your selected size exceeds the estimated text controls. Compare a magnifier or in-app zoom."
        : "Start with the text controls, then use magnification if needed.",
    },
  );
  if (device.type !== "android")
    settings.push({
      id: "transparency",
      name: device.type === "windows" ? "Transparency effects" : "Reduce transparency",
      value:
        device.type === "windows" ? "Off to try solid backgrounds" : "On to try solid backgrounds",
      path: device.type === "windows" ? `${p.display} › Visual effects` : p.display,
      reason:
        "Compare solid backgrounds with the default appearance. Availability varies by device.",
    });
  if (device.type === "ios" || device.type === "mac")
    settings.push({
      id: "true-tone",
      name: "True Tone",
      value: "Optional · On for ambient colour matching",
      path:
        device.type === "ios" ? "Settings › Display & Brightness" : "System Settings › Displays",
      reason: "Available on supported screens. Not a prescription-based correction.",
    });
  const notes = [
    "Settings are approximate starting points. Test them on your preferred device at your usual distance; browser samples do not measure visual acuity or physical font size.",
  ];
  if (rx.od.add > 0 || rx.os.add > 0)
    notes.push(
      "Your prescription includes a reading addition. Ask your eye-care professional whether your lenses suit your screen distance; a reading add alone cannot identify the best viewing distance.",
    );
  if (!corrected)
    notes.push(
      "Enlargement may help access text, but a normal display cannot refocus light to correct myopia, hyperopia or astigmatism.",
    );
  return {
    settings,
    selectedScale: scale,
    withinTextControls: !needsZoom,
    notes,
    warning: !corrected
      ? "Without glasses or contacts, readability cannot be predicted from this prescription. If text stays blurred, use your prescribed correction and consult an eye-care professional."
      : needsZoom
        ? "This size exceeds the estimated text controls. Try magnification and check readability on your device."
        : null,
  };
}
