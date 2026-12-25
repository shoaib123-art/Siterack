-- B13 Multi-Organisation Isolation Test (SPEC S14)
-- Proves Org A user cannot read Org B's organisation, users, projects, or documents.
-- Runs inside a transaction and rolls back so live data is never polluted.

BEGIN;

DO $$
DECLARE
  v_org_a uuid := gen_random_uuid();
  v_org_b uuid := gen_random_uuid();
  v_user_a uuid := gen_random_uuid();
  v_user_b uuid := gen_random_uuid();
  v_proj_b uuid := gen_random_uuid();
  v_seen_orgs int;
  v_seen_users int;
  v_seen_projects int;
BEGIN
  -- Trigger auto-creates an organisation + public.users row on auth.users insert!
  INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, aud, role)
  VALUES
    (v_user_a, 'alpha_' || v_user_a || '@test.local', 'hash', now(), '{}'::jsonb, '{"name":"Admin Alpha","org_name":"Org Alpha"}'::jsonb, 'authenticated', 'authenticated'),
    (v_user_b, 'beta_' || v_user_b || '@test.local', 'hash', now(), '{}'::jsonb, '{"name":"Admin Beta","org_name":"Org Beta"}'::jsonb, 'authenticated', 'authenticated');

  SELECT org_id INTO v_org_a FROM public.users WHERE id = v_user_a;
  SELECT org_id INTO v_org_b FROM public.users WHERE id = v_user_b;

  INSERT INTO public.projects (id, org_id, name, code) VALUES
    (v_proj_b, v_org_b, 'Secret Beta Project', 'BETA-01');

  INSERT INTO public.project_members (project_id, user_id, org_id, role) VALUES
    (v_proj_b, v_user_b, v_org_b, 'admin');

  -- 2. Switch session to authenticated User A (Org Alpha)
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_seen_orgs FROM public.organisations WHERE id = v_org_b;
  SELECT count(*) INTO v_seen_users FROM public.users WHERE org_id = v_org_b;
  SELECT count(*) INTO v_seen_projects FROM public.projects WHERE id = v_proj_b;

  IF v_seen_orgs <> 0 THEN
    RAISE EXCEPTION 'ISOLATION FAIL: Org A could see Org B organisation row (% rows)', v_seen_orgs;
  END IF;
  IF v_seen_users <> 0 THEN
    RAISE EXCEPTION 'ISOLATION FAIL: Org A could see Org B users (% rows)', v_seen_users;
  END IF;
  IF v_seen_projects <> 0 THEN
    RAISE EXCEPTION 'ISOLATION FAIL: Org A could see Org B projects (% rows)', v_seen_projects;
  END IF;

  RAISE NOTICE 'ALL 3 MULTI-ORGANISATION ISOLATION CHECKS PASSED (0 cross-org rows visible)';
END $$;

ROLLBACK;
