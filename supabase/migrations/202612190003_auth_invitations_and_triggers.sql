-- B2 Migration 3: Project invitations table + auth sign-up & project creator triggers

CREATE TABLE IF NOT EXISTS public.project_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'consultant' CHECK (role IN ('admin', 'consultant', 'viewer')),
  invited_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, email)
);

CREATE INDEX IF NOT EXISTS idx_project_invitations_email ON public.project_invitations(lower(email));
CREATE INDEX IF NOT EXISTS idx_project_invitations_project_id ON public.project_invitations(project_id);

ALTER TABLE public.project_invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "invitations_select_admin_or_self" ON public.project_invitations
  FOR SELECT TO authenticated
  USING (
    private.is_project_admin(project_id)
    OR lower(email) = lower(coalesce((SELECT auth.jwt() ->> 'email'), ''))
  );

CREATE POLICY "invitations_insert_admin" ON public.project_invitations
  FOR INSERT TO authenticated
  WITH CHECK (private.is_project_admin(project_id));

CREATE POLICY "invitations_delete_admin" ON public.project_invitations
  FOR DELETE TO authenticated
  USING (private.is_project_admin(project_id));

-- Auto-provision public.users & organisation (or accept pending invite) when a new auth user signs up
CREATE OR REPLACE FUNCTION private.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_invite record;
  v_org_id uuid;
  v_role text := 'admin';
  v_name text;
  v_org_name text;
BEGIN
  v_name := coalesce(nullif(trim(NEW.raw_user_meta_data ->> 'name'), ''), split_part(NEW.email, '@', 1));
  v_org_name := coalesce(nullif(trim(NEW.raw_user_meta_data ->> 'org_name'), ''), v_name || '''s Organisation');

  -- Check for a pending invitation by email
  SELECT * INTO v_invite
  FROM public.project_invitations
  WHERE lower(email) = lower(NEW.email) AND accepted_at IS NULL
  ORDER BY created_at ASC
  LIMIT 1;

  IF FOUND THEN
    v_org_id := v_invite.org_id;
    v_role := v_invite.role;
  ELSE
    INSERT INTO public.organisations (name)
    VALUES (v_org_name)
    RETURNING id INTO v_org_id;
  END IF;

  INSERT INTO public.users (id, org_id, name, email, role)
  VALUES (NEW.id, v_org_id, v_name, NEW.email, v_role)
  ON CONFLICT (id) DO NOTHING;

  -- Accept any pending invitations for this email
  FOR v_invite IN
    SELECT * FROM public.project_invitations
    WHERE lower(email) = lower(NEW.email) AND accepted_at IS NULL
  LOOP
    INSERT INTO public.project_members (project_id, user_id, org_id, role)
    VALUES (v_invite.project_id, NEW.id, v_invite.org_id, v_invite.role)
    ON CONFLICT (project_id, user_id) DO NOTHING;

    UPDATE public.project_invitations
    SET accepted_at = now()
    WHERE id = v_invite.id;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_auth_user();

-- Auto-add creator to project_members as admin whenever a project is inserted
CREATE OR REPLACE FUNCTION private.handle_new_project()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL THEN
    INSERT INTO public.project_members (project_id, user_id, org_id, role)
    VALUES (NEW.id, (SELECT auth.uid()), NEW.org_id, 'admin')
    ON CONFLICT (project_id, user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_project_created ON public.projects;
CREATE TRIGGER on_project_created
  AFTER INSERT ON public.projects
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_project();
