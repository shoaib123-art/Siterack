-- Automated RLS Isolation Test (B2 & SPEC S10 #10)
-- Proves:
-- 1. User A sees ONLY Project A (cannot see User B's Project B)
-- 2. User B sees ONLY Project B (cannot see User A's Project A)
-- 3. User A cannot UPDATE Project B
-- 4. Viewer can SELECT Project A but is blocked from INSERT into documents
-- 5. Consultant can INSERT into documents but cannot DELETE (Admin-only)
-- Runs inside a transaction and rolls back so no test data is left behind.

BEGIN;

DO $$
DECLARE
  v_org_a uuid := 'aaaa0001-0000-4000-8000-000000000001';
  v_org_b uuid := 'bbbb0001-0000-4000-8000-000000000001';
  v_user_a uuid := 'aaaa0002-0000-4000-8000-000000000001';
  v_user_b uuid := 'bbbb0002-0000-4000-8000-000000000001';
  v_viewer_a uuid := 'aaaa0003-0000-4000-8000-000000000001';
  v_consultant_a uuid := 'aaaa0004-0000-4000-8000-000000000001';
  v_proj_a uuid := 'aaaa0005-0000-4000-8000-000000000001';
  v_proj_b uuid := 'bbbb0005-0000-4000-8000-000000000001';
  v_doc_id uuid := 'aaaa0006-0000-4000-8000-000000000001';
  v_cnt integer;
  v_blocked boolean := false;
BEGIN
  -- Setup two isolated organisations, users, projects, and memberships
  INSERT INTO public.organisations (id, name) VALUES (v_org_a, 'Org A'), (v_org_b, 'Org B');
  INSERT INTO public.users (id, org_id, name, email, role) VALUES
    (v_user_a, v_org_a, 'User A', 'usera@test.local', 'admin'),
    (v_user_b, v_org_b, 'User B', 'userb@test.local', 'admin'),
    (v_viewer_a, v_org_a, 'Viewer A', 'viewera@test.local', 'viewer'),
    (v_consultant_a, v_org_a, 'Consultant A', 'consa@test.local', 'consultant');
  INSERT INTO public.projects (id, org_id, name) VALUES
    (v_proj_a, v_org_a, 'Project A'),
    (v_proj_b, v_org_b, 'Project B');
  INSERT INTO public.project_members (project_id, user_id, org_id, role) VALUES
    (v_proj_a, v_user_a, v_org_a, 'admin'),
    (v_proj_b, v_user_b, v_org_b, 'admin'),
    (v_proj_a, v_viewer_a, v_org_a, 'viewer'),
    (v_proj_a, v_consultant_a, v_org_a, 'consultant');

  -- Switch to Postgres `authenticated` role to enforce RLS
  SET LOCAL ROLE authenticated;

  -- TEST 1: User A sees Project A, NOT Project B
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO v_cnt FROM public.projects WHERE id = v_proj_a;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'FAIL Test 1a: User A should see Project A (got %)', v_cnt; END IF;
  SELECT count(*) INTO v_cnt FROM public.projects WHERE id = v_proj_b;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL Test 1b: User A MUST NOT see Project B (got %)', v_cnt; END IF;

  -- TEST 2: User A cannot UPDATE Project B
  UPDATE public.projects SET name = 'Hacked' WHERE id = v_proj_b;
  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL Test 2: User A updated Project B!'; END IF;

  -- TEST 3: User B sees Project B, NOT Project A
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO v_cnt FROM public.projects WHERE id = v_proj_b;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'FAIL Test 3a: User B should see Project B (got %)', v_cnt; END IF;
  SELECT count(*) INTO v_cnt FROM public.projects WHERE id = v_proj_a;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL Test 3b: User B MUST NOT see Project A (got %)', v_cnt; END IF;

  -- TEST 4: Viewer can read Project A, blocked from inserting a document
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_viewer_a, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO v_cnt FROM public.projects WHERE id = v_proj_a;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'FAIL Test 4a: Viewer A should see Project A'; END IF;
  BEGIN
    INSERT INTO public.documents (id, org_id, project_id, category, title, file_url)
    VALUES (v_doc_id, v_org_a, v_proj_a, 'Drawings', 'Viewer Upload', 'test.pdf');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'FAIL Test 4b: Viewer should be blocked from inserting documents'; END IF;

  -- TEST 5: Consultant can insert a document, but CANNOT delete it (Admin-only)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_consultant_a, 'role', 'authenticated')::text, true);
  INSERT INTO public.documents (id, org_id, project_id, category, title, file_url)
  VALUES (v_doc_id, v_org_a, v_proj_a, 'Drawings', 'Consultant Upload', 'test.pdf');
  DELETE FROM public.documents WHERE id = v_doc_id;
  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL Test 5: Consultant must NOT be able to delete documents'; END IF;

  RESET ROLE;
END $$;

ROLLBACK;
