import { useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { computeSettings } from "@/lib/vision/calc";
import { assertId, prescriptionQuery, rowToPrescription } from "@/lib/vision/data";
import { COMMON_RESOLUTIONS, DEVICE_DEFAULTS } from "@/lib/vision/device-scales";
import { deviceSchema, toNumber } from "@/lib/vision/schema";
import type { DeviceInput, DeviceType } from "@/lib/vision/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/prescriptions/$id/device")({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(prescriptionQuery(assertId(params.id)));
  },
  head: () => ({
    meta: [
      { title: "Choose your device — Sightline" },
      { name: "description", content: "Pick the device, screen size and viewing distance to get settings for." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Choose your device — Sightline" },
      { property: "og:description", content: "Pick the device, screen size and viewing distance to get settings for." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DeviceStep,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

const DEVICE_TYPES: DeviceType[] = ["ios", "android", "windows", "mac"];
const DEFAULT_RESOLUTION: Record<"windows" | "mac", string> = { windows: "1920x1080", mac: "2560x1664" };

function ChoiceCard({
  name,
  value,
  checked,
  onChange,
  title,
  body,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  body?: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border-2 bg-card p-4 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring",
        checked ? "border-primary bg-accent" : "border-border",
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        className="mt-1 size-5 shrink-0 accent-primary"
      />
      <span className="min-w-0">
        <span className="block text-lg font-bold">{title}</span>
        {body ? <span className="block text-muted-foreground">{body}</span> : null}
      </span>
    </label>
  );
}

function DeviceStep() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: row } = useSuspenseQuery(prescriptionQuery(id));

  const [type, setType] = useState<DeviceType>("ios");
  const [screen, setScreen] = useState(String(DEVICE_DEFAULTS.ios.screenInches));
  const [distance, setDistance] = useState(String(DEVICE_DEFAULTS.ios.distanceCm));
  const [resolution, setResolution] = useState(DEFAULT_RESOLUTION.windows);
  const [corrected, setCorrected] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const needsResolution = type === "windows" || type === "mac";
  const distanceNumber = toNumber(distance);

  function chooseType(next: DeviceType) {
    setType(next);
    setScreen(String(DEVICE_DEFAULTS[next].screenInches));
    setDistance(String(DEVICE_DEFAULTS[next].distanceCm));
    if (next === "windows" || next === "mac") setResolution(DEFAULT_RESOLUTION[next]);
  }

  const save = useMutation({
    mutationFn: async (device: DeviceInput) => {
      const result = computeSettings(rowToPrescription(row), device, corrected);
      const { data, error } = await supabase
        .from("device_configs")
        .insert({
          prescription_id: id,
          device_type: device.type,
          screen_inches: device.screenInches,
          viewing_distance_cm: device.viewingDistanceCm,
          resolution_width: device.resolutionWidth ?? null,
          resolution_height: device.resolutionHeight ?? null,
          correction_worn: corrected,
          settings: result.settings as unknown as Json,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: async (configId) => {
      await queryClient.invalidateQueries({ queryKey: ["prescriptions"] });
      await navigate({ to: "/results/$configId", params: { configId } });
    },
    onError: () => toast.error("Your settings weren't saved. Please try again."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = deviceSchema.safeParse({
      type,
      screenInches: toNumber(screen),
      viewingDistanceCm: distanceNumber,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        if (!(key in next)) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    const device: DeviceInput = { ...parsed.data };
    if (needsResolution) {
      const [w, h] = resolution.split("x").map(Number);
      if (w && h) {
        device.resolutionWidth = w;
        device.resolutionHeight = h;
      }
    }
    save.mutate(device);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <p className="text-sm font-bold uppercase tracking-widest text-primary">Step 2 of 2</p>
      <h1 className="mt-2 text-5xl">Choose your device</h1>
      <p className="mt-3 text-muted-foreground">Settings for: {row.label}</p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-8">
        <fieldset>
          <legend className="mb-3 text-lg font-bold">Which device?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {DEVICE_TYPES.map((t) => (
              <ChoiceCard
                key={t}
                name="device"
                value={t}
                checked={type === t}
                onChange={() => chooseType(t)}
                title={DEVICE_DEFAULTS[t].label}
              />
            ))}
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="screen" className="text-base">
              Screen size (inches, corner to corner)
            </Label>
            <Input
              id="screen"
              inputMode="decimal"
              className="h-12 text-lg md:text-lg"
              value={screen}
              onChange={(e) => setScreen(e.target.value)}
              aria-invalid={errors["screenInches"] ? true : undefined}
            />
            {errors["screenInches"] ? (
              <p role="alert" className="text-destructive">
                {errors["screenInches"]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="distance" className="text-base">
              Distance from your eyes (cm)
            </Label>
            <Input
              id="distance"
              inputMode="decimal"
              className="h-12 text-lg md:text-lg"
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
              aria-invalid={errors["viewingDistanceCm"] ? true : undefined}
              aria-describedby="distance-hint"
            />
            {errors["viewingDistanceCm"] ? (
              <p role="alert" className="text-destructive">
                {errors["viewingDistanceCm"]}
              </p>
            ) : null}
            <p id="distance-hint" className="text-sm text-muted-foreground">
              {Number.isFinite(distanceNumber) && distanceNumber > 0
                ? `About ${(distanceNumber / 2.54).toFixed(1)} inches. `
                : ""}
              Measure from your eyes to the screen in your usual position.
            </p>
          </div>

          {needsResolution ? (
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="resolution" className="text-base">
                Screen resolution
              </Label>
              <select
                id="resolution"
                className="h-12 w-full rounded-md border border-input bg-card px-3 text-lg focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                aria-describedby="resolution-hint"
              >
                {COMMON_RESOLUTIONS.map((r) => (
                  <option key={r.label} value={`${r.width}x${r.height}`}>
                    {r.label}
                  </option>
                ))}
              </select>
              <p id="resolution-hint" className="text-sm text-muted-foreground">
                {type === "windows"
                  ? "Shown in Settings › System › Display › Display resolution, marked “Recommended”."
                  : "The built-in resolution of your Mac's screen. Pick the closest match."}
              </p>
            </div>
          ) : null}
        </div>

        <fieldset>
          <legend className="mb-3 text-lg font-bold">How will you look at this screen?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <ChoiceCard
              name="correction"
              value="with"
              checked={corrected}
              onChange={() => setCorrected(true)}
              title="Wearing glasses or contacts"
              body="Settings for comfort with your correction on."
            />
            <ChoiceCard
              name="correction"
              value="without"
              checked={!corrected}
              onChange={() => setCorrected(false)}
              title="Without glasses or contacts"
              body="Text sized so you can read uncorrected, where possible."
            />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            You can switch between the two on the results page.
          </p>
        </fieldset>

        <Button type="submit" disabled={save.isPending} className="h-14 w-full text-lg sm:w-auto sm:px-10">
          {save.isPending ? "Working it out…" : "Show my settings"}
        </Button>
      </form>
    </div>
  );
}
