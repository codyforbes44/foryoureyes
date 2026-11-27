// Setting scales for each platform, kept as plain data so a value can be corrected in one place.
// Every list is in ascending order of text size.

export type Step = { label: string; scale: number };

/** iPhone / iPad body text in points for each Text Size position. Position 4 is the default. */
export const IOS_DEFAULT_BODY_PT = 17;
export const IOS_TEXT_STEPS: { label: string; pt: number; larger: boolean }[] = [
  { label: "position 4 of 7 (the default, middle of the slider)", pt: 17, larger: false },
  { label: "position 5 of 7", pt: 19, larger: false },
  { label: "position 6 of 7", pt: 21, larger: false },
  { label: "position 7 of 7 (far right)", pt: 23, larger: false },
  { label: "position 8 of 12 with Larger Accessibility Sizes on", pt: 28, larger: true },
  { label: "position 9 of 12 with Larger Accessibility Sizes on", pt: 33, larger: true },
  { label: "position 10 of 12 with Larger Accessibility Sizes on", pt: 40, larger: true },
  { label: "position 11 of 12 with Larger Accessibility Sizes on", pt: 47, larger: true },
  {
    label: "position 12 of 12 (far right) with Larger Accessibility Sizes on",
    pt: 53,
    larger: true,
  },
];
/** Points per inch: iPhones about 163, iPads about 132. */
export const IOS_PHONE_PT_PER_INCH = 163;
export const IOS_TABLET_PT_PER_INCH = 132;
/** Display Zoom "Larger Text" enlarges everything by roughly this much. */
export const IOS_DISPLAY_ZOOM_SCALE = 1.15;

/** Android body text: 16sp at 160 density-independent pixels per inch. */
export const ANDROID_BASE_SP = 16;
export const ANDROID_DP_PER_INCH = 160;
export const ANDROID_FONT_STEPS: Step[] = [
  { label: "100% (default)", scale: 1 },
  { label: "115%", scale: 1.15 },
  { label: "130%", scale: 1.3 },
  { label: "150%", scale: 1.5 },
  { label: "180%", scale: 1.8 },
  { label: "200% (largest)", scale: 2 },
];
export const ANDROID_DISPLAY_STEPS: Step[] = [
  { label: "Default", scale: 1 },
  { label: "one step larger than Default", scale: 1.1 },
  { label: "two steps larger than Default", scale: 1.2 },
  { label: "the largest step", scale: 1.3 },
];

/** Windows: typical text is about 14 pixels tall at 100% scale. */
export const WINDOWS_BASE_PX = 14;
export const WINDOWS_SCALE_STEPS = [100, 125, 150, 175, 200, 225, 250, 300, 350];
/** Never scale so far that the usable desktop gets narrower than this many pixels. */
export const WINDOWS_MIN_EFFECTIVE_WIDTH = 1024;
export const WINDOWS_TEXT_SIZE_MIN = 100;
export const WINDOWS_TEXT_SIZE_MAX = 225;

/** Mac: system text is 13 points; the Text Size setting defaults to 11pt. */
export const MAC_BASE_PT = 13;
export const MAC_RESOLUTION_STEPS: Step[] = [
  { label: "Default", scale: 1 },
  { label: "one step left of Default (towards Larger Text)", scale: 1.15 },
  { label: "Larger Text (far left)", scale: 1.33 },
];
export const MAC_TEXT_SIZE_DEFAULT_PT = 11;
export const MAC_TEXT_SIZES_PT = [11, 12, 13, 14, 15, 16, 17, 20, 24, 29, 35, 42];

export type Resolution = { label: string; width: number; height: number };
export const COMMON_RESOLUTIONS: Resolution[] = [
  { label: "1366 × 768 (HD)", width: 1366, height: 768 },
  { label: "1920 × 1080 (Full HD)", width: 1920, height: 1080 },
  { label: "1920 × 1200", width: 1920, height: 1200 },
  { label: "2560 × 1440 (QHD)", width: 2560, height: 1440 },
  { label: "2560 × 1600", width: 2560, height: 1600 },
  { label: "2560 × 1664 (MacBook Air 13)", width: 2560, height: 1664 },
  { label: "2880 × 1864 (MacBook Air 15)", width: 2880, height: 1864 },
  { label: "3024 × 1964 (MacBook Pro 14)", width: 3024, height: 1964 },
  { label: "3456 × 2234 (MacBook Pro 16)", width: 3456, height: 2234 },
  { label: "3840 × 2160 (4K)", width: 3840, height: 2160 },
  { label: "4480 × 2520 (iMac 24)", width: 4480, height: 2520 },
  { label: "5120 × 2880 (5K)", width: 5120, height: 2880 },
];

export const DEVICE_DEFAULTS: Record<
  "ios" | "android" | "windows" | "mac",
  {
    label: string;
    screenInches: number;
    distanceCm: number;
    minDistanceCm: number;
    maxDistanceCm: number;
  }
> = {
  ios: {
    label: "iPhone or iPad",
    screenInches: 6.1,
    distanceCm: 35,
    minDistanceCm: 20,
    maxDistanceCm: 60,
  },
  android: {
    label: "Android phone or tablet",
    screenInches: 6.5,
    distanceCm: 35,
    minDistanceCm: 20,
    maxDistanceCm: 60,
  },
  windows: {
    label: "Windows PC",
    screenInches: 24,
    distanceCm: 60,
    minDistanceCm: 35,
    maxDistanceCm: 100,
  },
  mac: { label: "Mac", screenInches: 13.6, distanceCm: 50, minDistanceCm: 35, maxDistanceCm: 100 },
};
