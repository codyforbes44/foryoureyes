export type Eye = { sphere: number; cylinder: number; axis: number; add: number };
export type Prescription = { od: Eye; os: Eye };
export type DeviceType = "ios" | "android" | "windows" | "mac";
export type DeviceInput = {
  type: DeviceType;
  screenInches: number;
  viewingDistanceCm: number;
  resolutionWidth?: number;
  resolutionHeight?: number;
  /** Personally chosen size, not an estimate of visual acuity. */
  scaleCorrected?: number;
  scaleUncorrected?: number;
};
export type Setting = { id: string; name: string; value: string; path: string; reason: string };
export type SettingsResult = {
  settings: Setting[];
  warning: string | null;
  notes: string[];
  selectedScale: number;
  /** Whether the selected enlargement fits the platform's estimated text controls. Not a medical reading assessment. */
  withinTextControls: boolean;
};
