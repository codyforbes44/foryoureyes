import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { computeSettings } from "@/lib/vision/calc";
import { assertId, deviceConfigQuery, rowToDevice, rowToPrescription } from "@/lib/vision/data";
import { DEVICE_DEFAULTS } from "@/lib/vision/device-scales";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/results/$configId")({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(deviceConfigQuery(assertId(params.configId)));
  },
  head: () => ({
    meta: [
      { title: "Your screen settings — Sightline" },
      { name: "description", content: "The settings to choose on your device, worked out from your prescription." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Your screen settings — Sightline" },
      { property: "og:description", content: "The settings to choose on your device, worked out from your prescription." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Results,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

function Results() {
  const { configId } = Route.useParams();
  const queryClient = useQueryClient();
  const { data: config } = useSuspenseQuery(deviceConfigQuery(configId));
  const [corrected, setCorrected] = useState(config.correction_worn);
  const [done, setDone] = useState<Record<string, boolean>>({});

  const device = rowToDevice(config);
  const rx = rowToPrescription(config.prescriptions);
  const result = computeSettings(rx, device, corrected);

  const saveChoice = useMutation({
    mutationFn: async (next: boolean) => {
      const settings = computeSettings(rx, device, next).settings;
      const { error } = await supabase
        .from("device_configs")
        .update({ correction_worn: next, settings: settings as unknown as Json })
        .eq("id", configId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["prescriptions"] });
      await queryClient.invalidateQueries({ queryKey: ["device-configs", configId] });
    },
    onError: () => toast.error("That choice wasn't saved, but the settings below are still correct."),
  });

  function choose(next: boolean) {
    if (next === corrected) return;
    setCorrected(next);
    setDone({});
    saveChoice.mutate(next);
  }

  const options = [
    { value: true, label: "With glasses or contacts" },
    { value: false, label: "Without" },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-5xl">Your screen settings</h1>
      <p className="mt-3 text-muted-foreground">
        {DEVICE_DEFAULTS[device.type].label}, {device.screenInches}″ screen at {device.viewingDistanceCm} cm ·{" "}
        {config.prescriptions.label}
      </p>

      <div role="group" aria-label="Correction worn" className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-muted p-1.5">
        {options.map((o) => (
          <button
            key={o.label}
            type="button"
            aria-pressed={corrected === o.value}
            onClick={() => choose(o.value)}
            className={cn(
              "min-h-12 cursor-pointer rounded-lg px-3 py-2 text-base font-bold transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
              corrected === o.value
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-accent",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>

      {result.warning ? (
        <div role="alert" className="mt-6 rounded-xl border border-warning-foreground/30 bg-warning p-4 text-warning-foreground">
          <p className="font-bold">Not comfortably readable at this distance</p>
          <p className="mt-1">{result.warning}</p>
        </div>
      ) : null}

      <dl className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <dt className="text-sm text-muted-foreground">Text enlargement needed</dt>
          <dd className="font-display text-4xl" data-testid="magnification">
            {result.magnificationNeeded}×
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <dt className="text-sm text-muted-foreground">Blur at the screen</dt>
          <dd className="font-display text-4xl">{result.blurDioptres.toFixed(2)} D</dd>
        </div>
      </dl>

      {result.notes.length > 0 ? (
        <ul className="mt-4 space-y-2 text-muted-foreground">
          {result.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : null}

      <h2 className="mt-10 text-4xl">Settings to change</h2>
      <p className="mt-2 text-muted-foreground">Tick each one off as you set it on your device.</p>
      <ul className="mt-5 space-y-3">
        {result.settings.map((s) => (
          <li key={s.id}>
            <label
              className={cn(
                "grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-xl border-2 bg-card p-4 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring",
                done[s.id] ? "border-primary bg-accent" : "border-border",
              )}
            >
              <input
                type="checkbox"
                className="mt-1 size-6 accent-primary"
                checked={done[s.id] ?? false}
                onChange={(e) => setDone({ ...done, [s.id]: e.target.checked })}
              />
              <span className="min-w-0">
                <span className="block text-sm font-bold uppercase tracking-wider text-muted-foreground">
                  {s.name}
                </span>
                <span className="mt-0.5 block text-xl font-bold">{s.value}</span>
                <span className="mt-2 block text-sm">
                  <span className="font-bold">Where: </span>
                  {s.path}
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">{s.reason}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      {device.type === "android" ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Menu names vary between phone makers. These are the standard Android names; on Samsung, Xiaomi
          and others the wording can differ slightly.
        </p>
      ) : null}

      <p className="mt-8 rounded-xl border border-border bg-muted p-4 text-sm text-muted-foreground">
        These are comfort settings calculated from your prescription. They are not medical advice and do
        not replace glasses, contact lenses or an eye examination.
      </p>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button asChild className="h-12 px-6 text-base">
          <Link to="/prescriptions/$id/device" params={{ id: config.prescription_id }}>
            Settings for another device
          </Link>
        </Button>
        <Button asChild variant="outline" className="h-12 px-6 text-base">
          <Link to="/prescriptions">My prescriptions</Link>
        </Button>
      </div>
    </div>
  );
}
