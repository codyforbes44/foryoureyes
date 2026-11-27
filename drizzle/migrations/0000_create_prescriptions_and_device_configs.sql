CREATE TABLE public.prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  label text NOT NULL DEFAULT 'My prescription',
  od_sphere numeric(5,2) NOT NULL DEFAULT 0,
  od_cylinder numeric(5,2) NOT NULL DEFAULT 0,
  od_axis smallint NOT NULL DEFAULT 0,
  od_add numeric(4,2) NOT NULL DEFAULT 0,
  os_sphere numeric(5,2) NOT NULL DEFAULT 0,
  os_cylinder numeric(5,2) NOT NULL DEFAULT 0,
  os_axis smallint NOT NULL DEFAULT 0,
  os_add numeric(4,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT prescriptions_label_len CHECK (char_length(label) BETWEEN 1 AND 60),
  CONSTRAINT prescriptions_sphere_range CHECK (od_sphere BETWEEN -20 AND 20 AND os_sphere BETWEEN -20 AND 20),
  CONSTRAINT prescriptions_cylinder_range CHECK (od_cylinder BETWEEN -10 AND 10 AND os_cylinder BETWEEN -10 AND 10),
  CONSTRAINT prescriptions_axis_range CHECK (od_axis BETWEEN 0 AND 180 AND os_axis BETWEEN 0 AND 180),
  CONSTRAINT prescriptions_add_range CHECK (od_add BETWEEN 0 AND 4 AND os_add BETWEEN 0 AND 4)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.prescriptions TO authenticated;
GRANT ALL ON public.prescriptions TO service_role;

ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can select prescriptions" ON public.prescriptions
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Owners can insert prescriptions" ON public.prescriptions
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Owners can update prescriptions" ON public.prescriptions
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Owners can delete prescriptions" ON public.prescriptions
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE INDEX prescriptions_user_created_idx ON public.prescriptions (user_id, created_at DESC);

CREATE TABLE public.device_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  prescription_id uuid NOT NULL REFERENCES public.prescriptions(id) ON DELETE CASCADE,
  device_type text NOT NULL,
  screen_inches numeric(4,1) NOT NULL,
  resolution_width integer,
  resolution_height integer,
  viewing_distance_cm numeric(5,1) NOT NULL,
  correction_worn boolean NOT NULL DEFAULT true,
  settings jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT device_configs_type CHECK (device_type IN ('ios', 'android', 'windows', 'mac')),
  CONSTRAINT device_configs_screen CHECK (screen_inches BETWEEN 3 AND 100),
  CONSTRAINT device_configs_distance CHECK (viewing_distance_cm BETWEEN 10 AND 300)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.device_configs TO authenticated;
GRANT ALL ON public.device_configs TO service_role;

ALTER TABLE public.device_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can select device configs" ON public.device_configs
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Owners can insert device configs" ON public.device_configs
  FOR INSERT TO authenticated WITH CHECK (
    (select auth.uid()) = user_id
    AND prescription_id IN (SELECT id FROM public.prescriptions WHERE user_id = (select auth.uid()))
  );
CREATE POLICY "Owners can update device configs" ON public.device_configs
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Owners can delete device configs" ON public.device_configs
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE INDEX device_configs_user_created_idx ON public.device_configs (user_id, created_at DESC);
CREATE INDEX device_configs_prescription_idx ON public.device_configs (prescription_id);