import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useServerFn } from "@tanstack/react-start";
import { deleteRecordFn } from "@/lib/vision.functions";
import { prescriptionsQuery, type PrescriptionRow } from "@/lib/vision/data";
import { DEVICE_DEFAULTS } from "@/lib/vision/device-scales";
import { formatDioptre } from "@/lib/vision/schema";
import type { DeviceType } from "@/lib/vision/types";

export const Route = createFileRoute("/_authenticated/prescriptions/")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(prescriptionsQuery());
  },
  head: () => ({
    meta: [
      { title: "My prescriptions — Sightline" },
      {
        name: "description",
        content: "Your saved prescriptions and the device settings made from them.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "My prescriptions — Sightline" },
      {
        property: "og:description",
        content: "Your saved prescriptions and the device settings made from them.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Prescriptions,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

function eyeLine(sphere: number, cylinder: number, axis: number, add: number) {
  const parts = [`SPH ${formatDioptre(sphere)}`];
  if (cylinder !== 0) parts.push(`CYL ${formatDioptre(cylinder)} × ${axis}`);
  if (add !== 0) parts.push(`ADD ${formatDioptre(add)}`);
  return parts.join("  ·  ");
}

function ConfirmDelete({
  trigger,
  title,
  body,
  onConfirm,
}: {
  trigger: string;
  title: string;
  body: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          className="h-10 px-3 text-base text-destructive hover:text-destructive"
        >
          {trigger}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Prescriptions() {
  const queryClient = useQueryClient();
  const { data: rows } = useSuspenseQuery(prescriptionsQuery());

  const deleteOnServer = useServerFn(deleteRecordFn);
  const remove = useMutation({
    mutationFn: (values: { table: "prescriptions" | "device_configs"; id: string }) =>
      deleteOnServer({ data: values }),
    onSuccess: async (_d, vars) => {
      await queryClient.invalidateQueries({ queryKey: ["prescriptions"] });
      queryClient.removeQueries({ queryKey: ["device-configs"] });
      toast.success(
        vars.table === "prescriptions" ? "Prescription deleted" : "Device settings deleted",
      );
    },
    onError: () => toast.error("That wasn't deleted. Please try again."),
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-5xl">My prescriptions</h1>
        <Button asChild className="h-12 px-6 text-base">
          <Link to="/prescriptions/new">Add a prescription</Link>
        </Button>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-lg border border-dashed border-border bg-card p-8 text-center">
          <p className="text-lg">You haven't saved a prescription yet.</p>
          <p className="mt-1 text-muted-foreground">
            Add one to get the screen settings that match your eyes.
          </p>
        </div>
      ) : (
        <ul className="mt-8 space-y-6">
          {rows.map((row) => {
            const rx: PrescriptionRow = row;
            return (
              <li key={rx.id} className="rounded-lg border border-border bg-card p-5">
                <h2 className="text-3xl">{rx.label}</h2>
                <dl className="mt-3 space-y-1">
                  <div>
                    <dt className="inline font-bold">Right: </dt>
                    <dd className="inline">
                      {eyeLine(rx.od_sphere, rx.od_cylinder, rx.od_axis, rx.od_add)}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-bold">Left: </dt>
                    <dd className="inline">
                      {eyeLine(rx.os_sphere, rx.os_cylinder, rx.os_axis, rx.os_add)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Button asChild className="h-10 px-4 text-base">
                    <Link to="/prescriptions/$id/device" params={{ id: rx.id }}>
                      Get settings for a device
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="h-10 px-4 text-base">
                    <Link to="/prescriptions/$id/edit" params={{ id: rx.id }}>
                      Edit
                    </Link>
                  </Button>
                  <ConfirmDelete
                    trigger="Delete"
                    title={`Delete “${rx.label}”?`}
                    body="This also deletes the device settings saved for it. This can't be undone."
                    onConfirm={() => remove.mutate({ table: "prescriptions", id: rx.id })}
                  />
                </div>

                {row.device_configs.length > 0 ? (
                  <div className="mt-5 border-t border-border pt-4">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                      Saved device settings
                    </h3>
                    <ul className="mt-2 divide-y divide-border">
                      {row.device_configs.map((c) => (
                        <li
                          key={c.id}
                          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2"
                        >
                          <Link
                            to="/results/$configId"
                            params={{ configId: c.id }}
                            className="min-w-0 text-primary underline underline-offset-4"
                          >
                            {DEVICE_DEFAULTS[c.device_type as DeviceType].label}, {c.screen_inches}″
                            at {c.viewing_distance_cm} cm ·{" "}
                            {c.correction_worn ? "with glasses" : "without glasses"}
                          </Link>
                          <ConfirmDelete
                            trigger="Remove"
                            title="Remove these device settings?"
                            body="Your prescription stays saved."
                            onConfirm={() => remove.mutate({ table: "device_configs", id: c.id })}
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
