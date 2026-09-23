CREATE TABLE public.org_ftl_limits (
  org_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  fdp_by_sectors jsonb NOT NULL DEFAULT '{"1":13,"2":12.5,"3":12,"4":11.5,"5":11,"6":10.5,"7":10,"8":9}'::jsonb,
  min_rest_hours numeric NOT NULL DEFAULT 10,
  max_hours_7d numeric NOT NULL DEFAULT 60,
  max_hours_28d numeric NOT NULL DEFAULT 190,
  ops_manual_ref text,
  approved_by_authority text,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.org_ftl_limits TO authenticated;
GRANT ALL ON public.org_ftl_limits TO service_role;
ALTER TABLE public.org_ftl_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ftl_read" ON public.org_ftl_limits FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()) OR public.user_in_org(auth.uid(), org_id));
CREATE POLICY "ftl_write" ON public.org_ftl_limits FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()) OR public.user_has_org_role(auth.uid(), org_id, 'admin'))
  WITH CHECK (public.is_super_admin(auth.uid()) OR public.user_has_org_role(auth.uid(), org_id, 'admin'));
CREATE TRIGGER org_ftl_limits_touch BEFORE UPDATE ON public.org_ftl_limits
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.lock_approved_logbook_entry()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.approval_status = 'approved' AND NOT public.is_super_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Approved logbook entries are locked compliance records';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.lock_approved_logbook_entry() FROM public, anon;
CREATE TRIGGER logbook_lock_approved BEFORE UPDATE OR DELETE ON public.pilot_logbook_entries
  FOR EACH ROW EXECUTE FUNCTION public.lock_approved_logbook_entry();