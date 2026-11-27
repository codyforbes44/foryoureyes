import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { ReadabilityControl } from "@/components/readability-control";
import { Button } from "@/components/ui/button";
import { computeSettings } from "@/lib/vision/calc";
import { assertId, deviceConfigQuery, rowToDevice, rowToPrescription } from "@/lib/vision/data";
import { DEVICE_DEFAULTS } from "@/lib/vision/device-scales";
import { updateDeviceFn } from "@/lib/vision.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/results/$configId")({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(deviceConfigQuery(assertId(params.configId)));
  },
  head: () => ({
    meta: [
      { title: "Your screen settings — Sightline" },
      {
        name: "description",
        content:
          "Starting settings for your device based on your prescription and preferred text size.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Your screen settings — Sightline" },
      {
        property: "og:description",
        content:
          "Starting settings for your device based on your prescription and preferred text size.",
      },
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
  const [scaleCorrected, setScaleCorrected] = useState(config.scale_corrected);
  const [scaleUncorrected, setScaleUncorrected] = useState(config.scale_uncorrected);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const device = { ...rowToDevice(config), scaleCorrected, scaleUncorrected };
  const result = computeSettings(rowToPrescription(config.prescriptions), device, corrected);
  const updateOnServer = useServerFn(updateDeviceFn);
  const save = useMutation({
    mutationFn: () =>
      updateOnServer({ data: { id: configId, corrected, scaleCorrected, scaleUncorrected } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["prescriptions"] });
      await queryClient.invalidateQueries({ queryKey: ["device-configs", configId] });
      toast.success("Preferences saved");
    },
    onError: () => toast.error("Your preferences were not saved. Please try again."),
  });
  const choose = (next: boolean) => {
    if (next !== corrected) {
      setCorrected(next);
      setDone({});
    }
  };
  const options = [
    { value: true, label: "With glasses or contacts" },
    { value: false, label: "Without" },
  ];
  const changed =
    corrected !== config.correction_worn ||
    scaleCorrected !== config.scale_corrected ||
    scaleUncorrected !== config.scale_uncorrected;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-5xl">Your screen settings</h1>
      <p className="mt-3 text-muted-foreground">
        {DEVICE_DEFAULTS[device.type].label}, {device.screenInches}″ screen at{" "}
        {device.viewingDistanceCm} cm · {config.prescriptions.label}
      </p>
      <div
        role="group"
        aria-label="Correction worn"
        className="mt-6 grid grid-cols-2 gap-2 rounded-lg bg-muted p-1.5"
      >
        {options.map((o) => (
          <Button
            variant="ghost"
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
          </Button>
        ))}
      </div>
      <section className="mt-6 border-y border-border py-6" aria-labelledby="preference-heading">
        <h2 id="preference-heading" className="text-3xl">
          Fine-tune text size
        </h2>
        <div className="mt-4">
          <ReadabilityControl
            value={corrected ? scaleCorrected : scaleUncorrected}
            corrected={corrected}
            onChange={corrected ? setScaleCorrected : setScaleUncorrected}
          />
        </div>
        <Button
          type="button"
          disabled={!changed || save.isPending}
          onClick={() => save.mutate()}
          className="mt-5 h-12 px-6 text-base"
        >
          {save.isPending ? "Saving…" : "Save these preferences"}
        </Button>
      </section>
      {result.warning ? (
        <div
          role="alert"
          className="mt-6 rounded-lg border border-warning-foreground/30 bg-warning p-4 text-warning-foreground"
        >
          <p className="font-bold">Check this on your device</p>
          <p className="mt-1">{result.warning}</p>
        </div>
      ) : null}
      <ul className="mt-6 space-y-2 text-muted-foreground">
        {result.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <h2 className="mt-10 text-4xl">Settings to try</h2>
      <p className="mt-2 text-muted-foreground">
        Change one setting at a time. Keep the one that looks clearer and more comfortable to you.
      </p>
      <ul className="mt-5 space-y-3">
        {result.settings.map((s) => (
          <li key={s.id}>
            <label
              className={cn(
                "grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-lg border-2 bg-card p-4 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring",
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
          Android settings vary by manufacturer and version. Look for these names in Settings if the
          path is different.
        </p>
      ) : null}
      <p className="mt-8 rounded-lg border border-border bg-muted p-4 text-sm text-muted-foreground">
        These are comfort settings based on your prescription and preferences. They are not medical
        advice and do not replace glasses, contact lenses or an eye examination.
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
