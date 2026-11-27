import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { prescriptionSchema, deviceSchema } from "./vision/schema";
import { rowToDevice, rowToPrescription, toRow } from "./vision/model";
import { computeSettings } from "./vision/calc";

export const listPrescriptionsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("prescriptions")
      .select("*, device_configs(*)")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .order("created_at", { referencedTable: "device_configs", ascending: false })
      .limit(100);
    if (error) throw error;
    return data;
  });
export const getPrescriptionFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("prescriptions")
      .select("*")
      .eq("user_id", context.userId)
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    return row;
  });
export const getDeviceFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("device_configs")
      .select("*, prescriptions(*)")
      .eq("user_id", context.userId)
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    if (!row?.prescriptions) return null;
    return { ...row, prescriptions: row.prescriptions };
  });
export const createPrescriptionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => prescriptionSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("prescriptions")
      .insert({ ...toRow(data), user_id: context.userId })
      .select("id")
      .single();
    if (error) throw error;
    return row.id;
  });
export const updatePrescriptionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), values: prescriptionSchema }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("prescriptions")
      .update({ ...toRow(data.values), updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id")
      .single();
    if (error) throw error;
    // Results always recompute from current prescription. Refresh the stored settings as well.
    const { data: configs, error: readError } = await context.supabase
      .from("device_configs")
      .select("*")
      .eq("prescription_id", data.id)
      .eq("user_id", context.userId)
      .limit(1000);
    if (readError) throw readError;
    for (const config of configs) {
      const settings = computeSettings(
        data.values,
        rowToDevice(config),
        config.correction_worn,
      ).settings;
      const { error: updateError } = await context.supabase
        .from("device_configs")
        .update({ settings: settings as unknown as Json })
        .eq("id", config.id)
        .eq("user_id", context.userId);
      if (updateError) throw updateError;
    }
    return { saved: true };
  });
export const createDeviceFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({ prescriptionId: z.string().uuid(), device: deviceSchema, corrected: z.boolean() })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: rx, error: rxError } = await context.supabase
      .from("prescriptions")
      .select("*")
      .eq("id", data.prescriptionId)
      .eq("user_id", context.userId)
      .single();
    if (rxError) throw rxError;
    const result = computeSettings(rowToPrescription(rx), data.device, data.corrected);
    const { data: row, error } = await context.supabase
      .from("device_configs")
      .insert({
        user_id: context.userId,
        prescription_id: data.prescriptionId,
        device_type: data.device.type,
        screen_inches: data.device.screenInches,
        viewing_distance_cm: data.device.viewingDistanceCm,
        resolution_width: data.device.resolutionWidth ?? null,
        resolution_height: data.device.resolutionHeight ?? null,
        correction_worn: data.corrected,
        scale_corrected: data.device.scaleCorrected,
        scale_uncorrected: data.device.scaleUncorrected,
        settings: result.settings as unknown as Json,
      })
      .select("id")
      .single();
    if (error) throw error;
    return row.id;
  });
export const updateDeviceFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        corrected: z.boolean(),
        scaleCorrected: z.number().min(1).max(4),
        scaleUncorrected: z.number().min(1).max(4),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error: readError } = await context.supabase
      .from("device_configs")
      .select("*, prescriptions(*)")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .single();
    if (readError) throw readError;
    if (!row.prescriptions) throw new Error("Prescription unavailable");
    const device = {
      ...rowToDevice(row),
      scaleCorrected: data.scaleCorrected,
      scaleUncorrected: data.scaleUncorrected,
    };
    const result = computeSettings(rowToPrescription(row.prescriptions), device, data.corrected);
    const { error } = await context.supabase
      .from("device_configs")
      .update({
        correction_worn: data.corrected,
        scale_corrected: data.scaleCorrected,
        scale_uncorrected: data.scaleUncorrected,
        settings: result.settings as unknown as Json,
      })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id")
      .single();
    if (error) throw error;
    return { saved: true };
  });
export const deleteRecordFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({ table: z.enum(["prescriptions", "device_configs"]), id: z.string().uuid() })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from(data.table)
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id")
      .single();
    if (error) throw error;
    return { deleted: true };
  });
