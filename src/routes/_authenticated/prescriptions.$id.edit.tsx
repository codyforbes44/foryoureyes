import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import { fieldsFromValues, PrescriptionForm } from "@/components/prescription-form";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { useServerFn } from "@tanstack/react-start";
import { updatePrescriptionFn } from "@/lib/vision.functions";
import { assertId, prescriptionQuery } from "@/lib/vision/data";
import type { PrescriptionValues } from "@/lib/vision/schema";

export const Route = createFileRoute("/_authenticated/prescriptions/$id/edit")({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(prescriptionQuery(assertId(params.id)));
  },
  head: () => ({
    meta: [
      { title: "Edit prescription — Sightline" },
      { name: "description", content: "Change the numbers saved for this prescription." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Edit prescription — Sightline" },
      { property: "og:description", content: "Change the numbers saved for this prescription." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EditPrescription,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

function EditPrescription() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: row } = useSuspenseQuery(prescriptionQuery(id));

  const saveOnServer = useServerFn(updatePrescriptionFn);
  const save = useMutation({
    mutationFn: (values: PrescriptionValues) => saveOnServer({ data: { id, values } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["prescriptions"] });
      await queryClient.invalidateQueries({ queryKey: ["device-configs"] });
      toast.success("Prescription updated");
      await navigate({ to: "/prescriptions" });
    },
    onError: () => toast.error("Your changes weren't saved. Please try again."),
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-5xl">Edit prescription</h1>
      <p className="mt-3 max-w-xl text-muted-foreground">
        Device settings saved for this prescription are worked out again when you save.
      </p>
      <div className="mt-8">
        <PrescriptionForm
          initial={fieldsFromValues({
            label: row.label,
            od: {
              sphere: row.od_sphere,
              cylinder: row.od_cylinder,
              axis: row.od_axis,
              add: row.od_add,
            },
            os: {
              sphere: row.os_sphere,
              cylinder: row.os_cylinder,
              axis: row.os_axis,
              add: row.os_add,
            },
          })}
          submitLabel="Save changes"
          busy={save.isPending}
          onSubmit={(v) => save.mutate(v)}
        />
      </div>
    </div>
  );
}
