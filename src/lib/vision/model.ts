import type { Tables } from "@/integrations/supabase/types";
import type { PrescriptionValues } from "./schema";
import type { DeviceInput, DeviceType, Prescription } from "./types";
export type PrescriptionRow = Tables<"prescriptions">;
export type DeviceConfigRow = Tables<"device_configs">;

export function rowToPrescription(row: PrescriptionRow): Prescription {
  return {
    od: { sphere: row.od_sphere, cylinder: row.od_cylinder, axis: row.od_axis, add: row.od_add },
    os: { sphere: row.os_sphere, cylinder: row.os_cylinder, axis: row.os_axis, add: row.os_add },
  };
}

export function rowToDevice(row: DeviceConfigRow): DeviceInput {
  const device: DeviceInput = {
    type: row.device_type as DeviceType,
    screenInches: row.screen_inches,
    viewingDistanceCm: row.viewing_distance_cm,
    scaleCorrected: row.scale_corrected,
    scaleUncorrected: row.scale_uncorrected,
  };
  if (row.resolution_width != null && row.resolution_height != null) {
    device.resolutionWidth = row.resolution_width;
    device.resolutionHeight = row.resolution_height;
  }
  return device;
}

export function toRow(v: PrescriptionValues) {
  return {
    label: v.label,
    od_sphere: v.od.sphere,
    od_cylinder: v.od.cylinder,
    od_axis: v.od.cylinder === 0 ? 0 : v.od.axis,
    od_add: v.od.add,
    os_sphere: v.os.sphere,
    os_cylinder: v.os.cylinder,
    os_axis: v.os.cylinder === 0 ? 0 : v.os.axis,
    os_add: v.os.add,
  };
}
