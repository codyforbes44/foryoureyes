import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  prescriptionSchema,
  toNumber,
  type EyeFields,
  type PrescriptionValues,
} from "@/lib/vision/schema";

type Fields = { label: string; od: EyeFields; os: EyeFields };

const EMPTY_EYE: EyeFields = { sphere: "", cylinder: "", axis: "", add: "" };

const EYE_INPUTS: { key: keyof EyeFields; label: string; hint: string; placeholder: string }[] = [
  {
    key: "sphere",
    label: "Sphere (SPH)",
    hint: "Minus for short sight, plus for long sight. −20.00 to +20.00.",
    placeholder: "−2.25",
  },
  {
    key: "cylinder",
    label: "Cylinder (CYL)",
    hint: "Astigmatism. Leave empty if your prescription has none.",
    placeholder: "−0.75",
  },
  {
    key: "axis",
    label: "Axis",
    hint: "Direction of the astigmatism, 1 to 180. Only needed with a cylinder.",
    placeholder: "90",
  },
  {
    key: "add",
    label: "Add",
    hint: "Reading addition, 0 to +4.00. Leave empty if there is none.",
    placeholder: "+1.50",
  },
];

function text(n: number, signed: boolean): string {
  if (n === 0) return "";
  return signed && n > 0 ? `+${n.toFixed(2)}` : signed ? n.toFixed(2) : String(n);
}

export function fieldsFromValues(v: PrescriptionValues): Fields {
  const eye = (e: PrescriptionValues["od"]): EyeFields => ({
    sphere: text(e.sphere, true),
    cylinder: text(e.cylinder, true),
    axis: text(e.axis, false),
    add: text(e.add, true),
  });
  return { label: v.label, od: eye(v.od), os: eye(v.os) };
}

export function PrescriptionForm({
  initial,
  submitLabel,
  busy,
  onSubmit,
}: {
  initial?: Fields;
  submitLabel: string;
  busy: boolean;
  onSubmit: (values: PrescriptionValues) => void;
}) {
  const [fields, setFields] = useState<Fields>(
    initial ?? { label: "My prescription", od: EMPTY_EYE, os: EMPTY_EYE },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handle(e: FormEvent) {
    e.preventDefault();
    const eye = (f: EyeFields) => ({
      sphere: toNumber(f.sphere),
      cylinder: toNumber(f.cylinder),
      axis: toNumber(f.axis),
      add: toNumber(f.add),
    });
    const parsed = prescriptionSchema.safeParse({
      label: fields.label,
      od: eye(fields.od),
      os: eye(fields.os),
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        if (!(key in next)) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    onSubmit(parsed.data);
  }

  const eyes: { side: "od" | "os"; title: string }[] = [
    { side: "od", title: "Right eye (OD)" },
    { side: "os", title: "Left eye (OS)" },
  ];

  return (
    <form onSubmit={handle} noValidate className="space-y-8">
      <div className="space-y-2">
        <Label htmlFor="label" className="text-base">
          Name for this prescription
        </Label>
        <Input
          id="label"
          className="h-12 text-base md:text-base"
          maxLength={60}
          value={fields.label}
          onChange={(e) => setFields({ ...fields, label: e.target.value })}
          aria-invalid={errors["label"] ? true : undefined}
          aria-describedby={errors["label"] ? "label-error" : undefined}
        />
        {errors["label"] ? (
          <p id="label-error" role="alert" className="text-destructive">
            {errors["label"]}
          </p>
        ) : null}
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {eyes.map(({ side, title }) => (
          <fieldset key={side} className="rounded-lg border border-border bg-card p-5">
            <legend className="px-2 font-display text-3xl">{title}</legend>
            <div className="space-y-5">
              {EYE_INPUTS.map((input) => {
                const id = `${side}-${input.key}`;
                const error = errors[`${side}.${input.key}`];
                return (
                  <div key={input.key} className="space-y-1.5">
                    <Label htmlFor={id} className="text-base">
                      {input.label}
                    </Label>
                    <Input
                      id={id}
                      inputMode={input.key === "axis" ? "numeric" : "text"}
                      autoComplete="off"
                      placeholder={input.placeholder}
                      className="h-12 text-lg md:text-lg"
                      value={fields[side][input.key]}
                      onChange={(e) =>
                        setFields({
                          ...fields,
                          [side]: { ...fields[side], [input.key]: e.target.value },
                        })
                      }
                      aria-invalid={error ? true : undefined}
                      aria-describedby={`${id}-hint`}
                    />
                    {error ? (
                      <p role="alert" className="text-destructive">
                        {error}
                      </p>
                    ) : null}
                    <p id={`${id}-hint`} className="text-sm text-muted-foreground">
                      {input.hint}
                    </p>
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      <Button type="submit" disabled={busy} className="h-14 w-full text-lg sm:w-auto sm:px-10">
        {busy ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
