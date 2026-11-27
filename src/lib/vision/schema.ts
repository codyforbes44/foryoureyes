import { z } from "zod";

import type { Eye } from "./types";

const quarterStep = (v: number) => Math.abs(v * 4 - Math.round(v * 4)) < 1e-9;

const eyeSchema = z
  .object({
    sphere: z
      .number({ error: "Enter a number" })
      .finite("Enter a number")
      .min(-20, "Sphere is between −20.00 and +20.00")
      .max(20, "Sphere is between −20.00 and +20.00")
      .refine(quarterStep, "Use steps of 0.25"),
    cylinder: z
      .number({ error: "Enter a number" })
      .finite("Enter a number")
      .min(-10, "Cylinder is between −10.00 and +10.00")
      .max(10, "Cylinder is between −10.00 and +10.00")
      .refine(quarterStep, "Use steps of 0.25"),
    axis: z
      .number({ error: "Enter a whole number" })
      .finite("Enter a whole number")
      .int("Axis is a whole number")
      .min(0, "Axis is between 1 and 180")
      .max(180, "Axis is between 1 and 180"),
    add: z
      .number({ error: "Enter a number" })
      .finite("Enter a number")
      .min(0, "Add is between 0 and +4.00")
      .max(4, "Add is between 0 and +4.00")
      .refine(quarterStep, "Use steps of 0.25"),
  })
  .refine((e) => e.cylinder === 0 || e.axis >= 1, {
    message: "Axis is needed when there is a cylinder value",
    path: ["axis"],
  });

export const prescriptionSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Give this prescription a name")
    .max(60, "Keep the name under 60 characters"),
  od: eyeSchema,
  os: eyeSchema,
});

export type PrescriptionValues = z.infer<typeof prescriptionSchema>;

export const deviceSchema = z
  .object({
    type: z.enum(["ios", "android", "windows", "mac"]),
    screenInches: z
      .number({ error: "Enter the screen size" })
      .min(3, "Screen size is between 3 and 100 inches")
      .max(100, "Screen size is between 3 and 100 inches"),
    viewingDistanceCm: z
      .number({ error: "Enter the distance" })
      .min(10, "Distance is between 10 and 300 cm")
      .max(300, "Distance is between 10 and 300 cm"),
    resolutionWidth: z.number().int().min(320).max(16384).optional(),
    resolutionHeight: z.number().int().min(240).max(16384).optional(),
    scaleCorrected: z.number().min(1).max(4).default(1),
    scaleUncorrected: z.number().min(1).max(4).default(1),
  })
  .transform(({ resolutionWidth, resolutionHeight, ...rest }) => ({
    ...rest,
    ...(resolutionWidth === undefined ? {} : { resolutionWidth }),
    ...(resolutionHeight === undefined ? {} : { resolutionHeight }),
  }));

export type EyeFields = Record<keyof Eye, string>;

/** Blank fields count as zero; anything else must be a number. */
export function toNumber(text: string): number {
  const t = text.trim().replace("−", "-").replace(",", ".");
  if (t === "" || t === "+" || t === "-") return t === "" ? 0 : Number.NaN;
  return Number(t);
}

export function formatDioptre(n: number): string {
  if (n === 0) return "0.00";
  return `${n > 0 ? "+" : "−"}${Math.abs(n).toFixed(2)}`;
}
