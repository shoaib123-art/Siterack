-- B1 Migration 2: Strict Row-Level Security (RLS) on all 18 tables + Private Storage Buckets

-- 1. Private helper functions (SECURITY DEFINER in non-exposed `private` schema, pinned search_path)
CREATE OR REPLACE FUNCTION private.current_user_org_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.org_id
  FROM public.users u
  JOIN public.organisations o ON o.id = u.org_id
  WHERE u.id = (SELECT auth.uid())
    AND u.disabled = false
    AND o.is_disabled = false
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.is_org_admin(p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    JOIN public.organisations o ON o.id = u.org_id
    WHERE u.id = (SELECT auth.uid())
      AND u.org_id = p_org_id
      AND u.role = 'admin'
      AND u.disabled = false
      AND o.is_disabled = false
  );
$$;

CREATE OR REPLACE FUNCTION private.project_role(p_project_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1
      FROM public.projects p
      JOIN public.users u ON u.org_id = p.org_id
      JOIN public.organisations o ON o.id = p.org_id
      WHERE p.id = p_project_id
        AND u.id = (SELECT auth.uid())
        AND u.role = 'admin'
        AND u.disabled = false
        AND o.is_disabled = false
    ) THEN 'admin'
    ELSE (
      SELECT pm.role
      FROM public.project_members pm
      JOIN public.users u ON u.id = pm.user_id
      JOIN public.organisations o ON o.id = pm.org_id
      WHERE pm.project_id = p_project_id
        AND pm.user_id = (SELECT auth.uid())
        AND u.disabled = false
        AND o.is_disabled = false
      LIMIT 1
    )
  END;
$$;

CREATE OR REPLACE FUNCTION private.is_project_member(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.project_role(p_project_id) IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION private.can_write_project(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.project_role(p_project_id) IN ('admin', 'consultant');
$$;

CREATE OR REPLACE FUNCTION private.is_project_admin(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.project_role(p_project_id) = 'admin';
$$;

REVOKE ALL ON FUNCTION private.current_user_org_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_org_admin(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.project_role(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_project_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.can_write_project(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_project_admin(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION private.current_user_org_id() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_org_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.project_role(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_project_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_write_project(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_project_admin(uuid) TO authenticated;

-- 2. Enable RLS on all 18 public tables
ALTER TABLE public.organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boq_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boq_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dprs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dpr_activity_rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- 3. Policies per table

-- organisations
CREATE POLICY "org_select_own" ON public.organisations
  FOR SELECT TO authenticated
  USING (id = private.current_user_org_id());

CREATE POLICY "org_update_admin" ON public.organisations
  FOR UPDATE TO authenticated
  USING (private.is_org_admin(id))
  WITH CHECK (private.is_org_admin(id));

-- users
CREATE POLICY "users_select_same_org" ON public.users
  FOR SELECT TO authenticated
  USING (org_id = private.current_user_org_id());

CREATE POLICY "users_update_self_or_admin" ON public.users
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()) OR private.is_org_admin(org_id))
  WITH CHECK (org_id = private.current_user_org_id());

-- projects
CREATE POLICY "projects_select_member" ON public.projects
  FOR SELECT TO authenticated
  USING (private.is_project_member(id));

CREATE POLICY "projects_insert_admin" ON public.projects
  FOR INSERT TO authenticated
  WITH CHECK (private.is_org_admin(org_id));

CREATE POLICY "projects_update_admin" ON public.projects
  FOR UPDATE TO authenticated
  USING (private.is_project_admin(id))
  WITH CHECK (private.is_project_admin(id));

CREATE POLICY "projects_delete_admin" ON public.projects
  FOR DELETE TO authenticated
  USING (private.is_project_admin(id));

-- project_members
CREATE POLICY "pm_select_member" ON public.project_members
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "pm_insert_admin" ON public.project_members
  FOR INSERT TO authenticated
  WITH CHECK (private.is_project_admin(project_id));

CREATE POLICY "pm_update_admin" ON public.project_members
  FOR UPDATE TO authenticated
  USING (private.is_project_admin(project_id))
  WITH CHECK (private.is_project_admin(project_id));

CREATE POLICY "pm_delete_admin" ON public.project_members
  FOR DELETE TO authenticated
  USING (private.is_project_admin(project_id));

-- sites
CREATE POLICY "sites_select" ON public.sites
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "sites_write_admin" ON public.sites
  FOR INSERT TO authenticated
  WITH CHECK (private.is_project_admin(project_id));

CREATE POLICY "sites_update_admin" ON public.sites
  FOR UPDATE TO authenticated
  USING (private.is_project_admin(project_id))
  WITH CHECK (private.is_project_admin(project_id));

CREATE POLICY "sites_delete_admin" ON public.sites
  FOR DELETE TO authenticated
  USING (private.is_project_admin(project_id));

-- documents (Consultant + Admin upload/update; ONLY Admin can delete — SPEC S5.2)
CREATE POLICY "docs_select" ON public.documents
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "docs_insert" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "docs_update" ON public.documents
  FOR UPDATE TO authenticated
  USING (private.can_write_project(project_id))
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "docs_delete_admin_only" ON public.documents
  FOR DELETE TO authenticated
  USING (private.is_project_admin(project_id));

-- boq_revisions
CREATE POLICY "boq_rev_select" ON public.boq_revisions
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "boq_rev_insert" ON public.boq_revisions
  FOR INSERT TO authenticated
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "boq_rev_update" ON public.boq_revisions
  FOR UPDATE TO authenticated
  USING (private.can_write_project(project_id))
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "boq_rev_delete_admin" ON public.boq_revisions
  FOR DELETE TO authenticated
  USING (private.is_project_admin(project_id));

-- boq_items
CREATE POLICY "boq_items_select" ON public.boq_items
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "boq_items_insert" ON public.boq_items
  FOR INSERT TO authenticated
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "boq_items_update" ON public.boq_items
  FOR UPDATE TO authenticated
  USING (private.can_write_project(project_id))
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "boq_items_delete" ON public.boq_items
  FOR DELETE TO authenticated
  USING (private.can_write_project(project_id));

-- activities
CREATE POLICY "activities_select" ON public.activities
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "activities_insert" ON public.activities
  FOR INSERT TO authenticated
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "activities_update" ON public.activities
  FOR UPDATE TO authenticated
  USING (private.can_write_project(project_id))
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "activities_delete" ON public.activities
  FOR DELETE TO authenticated
  USING (private.can_write_project(project_id));

-- progress_entries
CREATE POLICY "progress_select" ON public.progress_entries
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "progress_insert" ON public.progress_entries
  FOR INSERT TO authenticated
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "progress_update" ON public.progress_entries
  FOR UPDATE TO authenticated
  USING (private.can_write_project(project_id))
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "progress_delete_admin" ON public.progress_entries
  FOR DELETE TO authenticated
  USING (private.is_project_admin(project_id));

-- dprs (Submitted DPRs are locked; only Admin can reopen/update a submitted DPR — SPEC S5.4)
CREATE POLICY "dprs_select" ON public.dprs
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "dprs_insert" ON public.dprs
  FOR INSERT TO authenticated
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "dprs_update" ON public.dprs
  FOR UPDATE TO authenticated
  USING (
    private.is_project_admin(project_id)
    OR (private.can_write_project(project_id) AND status = 'draft')
  )
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "dprs_delete_admin" ON public.dprs
  FOR DELETE TO authenticated
  USING (private.is_project_admin(project_id));

-- dpr_activity_rows
CREATE POLICY "dpr_rows_select" ON public.dpr_activity_rows
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "dpr_rows_insert" ON public.dpr_activity_rows
  FOR INSERT TO authenticated
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "dpr_rows_update" ON public.dpr_activity_rows
  FOR UPDATE TO authenticated
  USING (private.can_write_project(project_id))
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "dpr_rows_delete" ON public.dpr_activity_rows
  FOR DELETE TO authenticated
  USING (private.can_write_project(project_id));

-- photos
CREATE POLICY "photos_select" ON public.photos
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "photos_insert" ON public.photos
  FOR INSERT TO authenticated
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "photos_delete" ON public.photos
  FOR DELETE TO authenticated
  USING (private.can_write_project(project_id));

-- issues
CREATE POLICY "issues_select" ON public.issues
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "issues_insert" ON public.issues
  FOR INSERT TO authenticated
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "issues_update" ON public.issues
  FOR UPDATE TO authenticated
  USING (private.can_write_project(project_id))
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "issues_delete" ON public.issues
  FOR DELETE TO authenticated
  USING (private.can_write_project(project_id));

-- notices
CREATE POLICY "notices_select" ON public.notices
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "notices_insert" ON public.notices
  FOR INSERT TO authenticated
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "notices_update" ON public.notices
  FOR UPDATE TO authenticated
  USING (private.can_write_project(project_id))
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "notices_delete_admin" ON public.notices
  FOR DELETE TO authenticated
  USING (private.is_project_admin(project_id));

-- milestones
CREATE POLICY "milestones_select" ON public.milestones
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "milestones_insert" ON public.milestones
  FOR INSERT TO authenticated
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "milestones_update" ON public.milestones
  FOR UPDATE TO authenticated
  USING (private.can_write_project(project_id))
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "milestones_delete_admin" ON public.milestones
  FOR DELETE TO authenticated
  USING (private.is_project_admin(project_id));

-- staff
CREATE POLICY "staff_select" ON public.staff
  FOR SELECT TO authenticated
  USING (private.is_project_member(project_id));

CREATE POLICY "staff_insert" ON public.staff
  FOR INSERT TO authenticated
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "staff_update" ON public.staff
  FOR UPDATE TO authenticated
  USING (private.can_write_project(project_id))
  WITH CHECK (private.can_write_project(project_id));

CREATE POLICY "staff_delete_admin" ON public.staff
  FOR DELETE TO authenticated
  USING (private.is_project_admin(project_id));

-- audit_log (insert for project writes; read for org admins; never deleted)
CREATE POLICY "audit_select_admin" ON public.audit_log
  FOR SELECT TO authenticated
  USING (private.is_org_admin(org_id));

CREATE POLICY "audit_insert_member" ON public.audit_log
  FOR INSERT TO authenticated
  WITH CHECK (org_id = private.current_user_org_id());

-- 4. Private Storage Buckets (SPEC S9: private files, accessed via short-lived expiring signed URLs)
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES
  ('project-documents', 'project-documents', false, 26214400), -- 25 MB
  ('dpr-photos', 'dpr-photos', false, 5242880),                -- 5 MB
  ('dpr-pdfs', 'dpr-pdfs', false, 15728640)                    -- 15 MB
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit;

-- Storage RLS policies: object path format is "{org_id}/{project_id}/..."
DROP POLICY IF EXISTS "sitetrack_storage_select" ON storage.objects;
DROP POLICY IF EXISTS "sitetrack_storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "sitetrack_storage_update" ON storage.objects;
DROP POLICY IF EXISTS "sitetrack_storage_delete" ON storage.objects;

CREATE POLICY "sitetrack_storage_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id IN ('project-documents', 'dpr-photos', 'dpr-pdfs')
    AND private.is_project_member((storage.foldername(name))[2]::uuid)
  );

CREATE POLICY "sitetrack_storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('project-documents', 'dpr-photos', 'dpr-pdfs')
    AND private.can_write_project((storage.foldername(name))[2]::uuid)
  );

CREATE POLICY "sitetrack_storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('project-documents', 'dpr-photos', 'dpr-pdfs')
    AND private.can_write_project((storage.foldername(name))[2]::uuid)
  )
  WITH CHECK (
    bucket_id IN ('project-documents', 'dpr-photos', 'dpr-pdfs')
    AND private.can_write_project((storage.foldername(name))[2]::uuid)
  );

CREATE POLICY "sitetrack_storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('project-documents', 'dpr-photos', 'dpr-pdfs')
    AND private.is_project_admin((storage.foldername(name))[2]::uuid)
  );
