import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { PrescriptionForm } from "@/components/prescription-form";
import { supabase } from "@/integrations/supabase/client";
import { toRow } from "@/lib/vision/data";
import type { PrescriptionValues } from "@/lib/vision/schema";

export const Route = createFileRoute("/_authenticated/prescriptions/new")({
  head: () => ({
    meta: [
      { title: "Enter your prescription — Sightline" },
      { name: "description", content: "Type in the numbers from your eye prescription for each eye." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Enter your prescription — Sightline" },
      { property: "og:description", content: "Type in the numbers from your eye prescription for each eye." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewPrescription,
});

function NewPrescription() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const create = useMutation({
    mutationFn: async (values: PrescriptionValues) => {
      const { data, error } = await supabase.from("prescriptions").insert(toRow(values)).select("id").single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: ["prescriptions"] });
      await navigate({ to: "/prescriptions/$id/device", params: { id } });
    },
    onError: () => toast.error("Your prescription wasn't saved. Please try again."),
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <p className="text-sm font-bold uppercase tracking-widest text-primary">Step 1 of 2</p>
      <h1 className="mt-2 text-5xl">Enter your prescription</h1>
      <p className="mt-3 max-w-xl text-muted-foreground">
        Copy the numbers as they appear on your prescription. Include the plus or minus sign.
      </p>
      <div className="mt-8">
        <PrescriptionForm
          submitLabel="Save and choose a device"
          busy={create.isPending}
          onSubmit={(v) => create.mutate(v)}
        />
      </div>
    </div>
  );
}
