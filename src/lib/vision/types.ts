export type Eye = {
  sphere: number;
  cylinder: number;
  axis: number;
  add: number;
};

export type Prescription = {
  od: Eye; // right eye
  os: Eye; // left eye
};

export type DeviceType = "ios" | "android" | "windows" | "mac";

export type DeviceInput = {
  type: DeviceType;
  screenInches: number;
  viewingDistanceCm: number;
  /** Native pixel size of the screen. Needed for Windows and Mac, ignored on phones and tablets. */
  resolutionWidth?: number;
  resolutionHeight?: number;
};

export type Setting = {
  id: string;
  name: string;
  value: string;
  /** Where to find it in the device's own settings. */
  path: string;
  reason: string;
};

export type SettingsResult = {
  settings: Setting[];
  /** False when even the largest settings leave text too small at this distance. */
  readable: boolean;
  warning: string | null;
  notes: string[];
  /** Blur of the better eye at the screen, in dioptres. */
  blurDioptres: number;
  /** Text enlargement needed compared with the device's default text. */
  magnificationNeeded: number;
  /** Height of a capital-letter-sized "em" the text should reach, in millimetres. */
  requiredEmMm: number;
  /** Viewing distance that needs the least enlargement, when it differs from the one entered. */
  suggestedDistanceCm: number | null;
};
