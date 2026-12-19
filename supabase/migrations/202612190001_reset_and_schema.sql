-- B1 Migration 1: Reset old draft tables and create the approved SiteTrack (SPEC S8 + S14) schema

-- 1. Drop legacy draft tables (approved reset of SiteTrack dev DB)
DROP TABLE IF EXISTS
  public.ai_jobs,
  public.attendances,
  public.audit_logs,
  public.audit_log,
  public.boq_items,
  public.boq_versions,
  public.boq_revisions,
  public.documents,
  public.dpr_activity_rows,
  public.dpr_equipment,
  public.dpr_manpower,
  public.dpr_materials,
  public.dprs,
  public.issues,
  public.milestones,
  public.notices,
  public.notifications,
  public.photos,
  public.progress_entries,
  public.project_members,
  public.projects,
  public.sessions,
  public.sites,
  public.staff,
  public.staff_assignments,
  public.staff_profiles,
  public.subscriptions,
  public.tenants,
  public.users,
  public.variations,
  public.verification_tokens,
  public.wbs_nodes,
  public.accounts,
  public.activities,
  public.organisations
CASCADE;

-- 2. Private schema for RLS helper functions (not exposed via PostgREST API)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

-- 3. Core tables (18 tables from SPEC S8 + org_id for S14 multi-tenant isolation)

CREATE TABLE public.organisations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  logo_path text,
  dpr_template_path text,
  delay_threshold_pct integer NOT NULL DEFAULT 10 CHECK (delay_threshold_pct > 0),
  critical_threshold_pct integer NOT NULL DEFAULT 20 CHECK (critical_threshold_pct > delay_threshold_pct),
  default_geofence_m integer NOT NULL DEFAULT 100 CHECK (default_geofence_m >= 25),
  ai_enabled boolean NOT NULL DEFAULT true,
  is_disabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.users (
  id uuid PRIMARY KEY, -- matches auth.users.id
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'consultant' CHECK (role IN ('admin', 'consultant', 'viewer')),
  is_super_admin boolean NOT NULL DEFAULT false,
  disabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text,
  employer text,
  consultant text,
  contractor text,
  scope text,
  contract_value numeric(16,2) DEFAULT 0,
  budget numeric(16,2) DEFAULT 0,
  start_date date,
  end_date date,
  dpr_deadline_time time NOT NULL DEFAULT '17:00',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  address text,
  district text,
  lat double precision,
  lng double precision,
  geofence_radius_m integer NOT NULL DEFAULT 100 CHECK (geofence_radius_m >= 25),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.project_members (
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'consultant' CHECK (role IN ('admin', 'consultant', 'viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, user_id)
);

CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN (
    'Drawings', 'BOQ', 'LOA', 'Administrative Approval', 'Technical Sanction',
    'PC-I', 'IPCs', 'Progress Reports', 'Test Reports', 'Inspection Reports', 'Other'
  )),
  title text NOT NULL,
  doc_no text,
  revision text NOT NULL DEFAULT 'Rev 1',
  doc_date date,
  file_url text NOT NULL, -- private storage object path
  file_type text NOT NULL DEFAULT 'PDF',
  pinned boolean NOT NULL DEFAULT false,
  test_result text CHECK (test_result IS NULL OR test_result IN ('Pass', 'Fail')),
  ipc_number text,
  ipc_amount numeric(16,2),
  remarks text,
  uploaded_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.boq_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  file_url text,
  revision text NOT NULL DEFAULT 'Rev 1',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'confirmed')),
  source_total numeric(16,2),
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  name text NOT NULL,
  section text NOT NULL DEFAULT 'General',
  unit text NOT NULL DEFAULT 'cum',
  boq_qty numeric(16,3) NOT NULL DEFAULT 0,
  rate numeric(16,2) NOT NULL DEFAULT 0,
  weight numeric(10,6) NOT NULL DEFAULT 0,
  planned_start date,
  planned_finish date,
  status text NOT NULL DEFAULT 'not_started' CHECK (status IN (
    'not_started', 'in_progress', 'delayed', 'critical', 'on_hold', 'completed'
  )),
  is_extra boolean NOT NULL DEFAULT false,
  on_hold_reason text,
  archived boolean NOT NULL DEFAULT false,
  archive_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.boq_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  revision_id uuid NOT NULL REFERENCES public.boq_revisions(id) ON DELETE CASCADE,
  section text NOT NULL DEFAULT 'General',
  item_no text NOT NULL,
  description text NOT NULL,
  original_unit text,
  unit text NOT NULL,
  qty numeric(16,3) NOT NULL DEFAULT 0,
  rate numeric(16,2) NOT NULL DEFAULT 0,
  amount numeric(16,2) NOT NULL DEFAULT 0,
  activity_id uuid REFERENCES public.activities(id) ON DELETE SET NULL
);

CREATE TABLE public.dprs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  site_id uuid REFERENCES public.sites(id) ON DELETE SET NULL,
  date date NOT NULL,
  report_no text NOT NULL,
  weather text,
  site_status text NOT NULL DEFAULT 'Working' CHECK (site_status IN ('Working', 'Partly working', 'Stopped')),
  stopped_reason text,
  notes text,
  tomorrow_plan text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  pdf_url text,
  signature_url text,
  checkin_time timestamptz,
  checkin_lat double precision,
  checkin_lng double precision,
  checkin_ok boolean,
  away_reason text,
  location_flag text,
  submitted_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.progress_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  qty numeric(16,3) NOT NULL DEFAULT 0,
  percent numeric(7,2) NOT NULL DEFAULT 0,
  overrun_reason text,
  note text,
  dpr_id uuid REFERENCES public.dprs(id) ON DELETE SET NULL,
  entered_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.dpr_activity_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  dpr_id uuid NOT NULL REFERENCES public.dprs(id) ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  skilled integer NOT NULL DEFAULT 0 CHECK (skilled >= 0),
  unskilled integer NOT NULL DEFAULT 0 CHECK (unskilled >= 0),
  materials_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  equipment_json jsonb NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE public.photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  dpr_id uuid NOT NULL REFERENCES public.dprs(id) ON DELETE CASCADE,
  activity_id uuid REFERENCES public.activities(id) ON DELETE SET NULL,
  file_url text NOT NULL,
  lat double precision,
  lng double precision,
  taken_at timestamptz NOT NULL DEFAULT now(),
  caption text
);

CREATE TABLE public.issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  dpr_id uuid NOT NULL REFERENCES public.dprs(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('Material', 'Labour', 'Weather', 'Drawings', 'Payment', 'Access', 'Other')),
  description text NOT NULL,
  owner text NOT NULL DEFAULT 'Contractor',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  text text NOT NULL,
  reference text,
  deadline date,
  status text NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Repeated', 'Closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  due_date date NOT NULL,
  linked_activity_ids uuid[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'not_started' CHECK (status IN (
    'not_started', 'in_progress', 'delayed', 'critical', 'on_hold', 'completed'
  )),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text NOT NULL,
  organisation text,
  phone text,
  duties text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text NOT NULL,
  meta_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  timestamp timestamptz NOT NULL DEFAULT now()
);

-- 4. Indexes on foreign keys and tenant/project filters
CREATE INDEX idx_users_org_id ON public.users(org_id);
CREATE INDEX idx_projects_org_id ON public.projects(org_id);
CREATE INDEX idx_sites_project_id ON public.sites(project_id);
CREATE INDEX idx_project_members_user_id ON public.project_members(user_id);
CREATE INDEX idx_project_members_org_id ON public.project_members(org_id);
CREATE INDEX idx_documents_project_id ON public.documents(project_id);
CREATE INDEX idx_documents_category ON public.documents(project_id, category);
CREATE INDEX idx_boq_revisions_project_id ON public.boq_revisions(project_id);
CREATE INDEX idx_boq_items_revision_id ON public.boq_items(revision_id);
CREATE INDEX idx_boq_items_activity_id ON public.boq_items(activity_id);
CREATE INDEX idx_activities_project_id ON public.activities(project_id);
CREATE INDEX idx_progress_entries_activity_id ON public.progress_entries(activity_id);
CREATE INDEX idx_progress_entries_project_id ON public.progress_entries(project_id);
CREATE INDEX idx_progress_entries_dpr_id ON public.progress_entries(dpr_id);
CREATE INDEX idx_dprs_project_date ON public.dprs(project_id, date DESC);
CREATE INDEX idx_dpr_activity_rows_dpr_id ON public.dpr_activity_rows(dpr_id);
CREATE INDEX idx_photos_dpr_id ON public.photos(dpr_id);
CREATE INDEX idx_issues_dpr_id ON public.issues(dpr_id);
CREATE INDEX idx_notices_project_id ON public.notices(project_id);
CREATE INDEX idx_milestones_project_id ON public.milestones(project_id);
CREATE INDEX idx_staff_project_id ON public.staff(project_id);
CREATE INDEX idx_audit_log_project_id ON public.audit_log(project_id, timestamp DESC);
