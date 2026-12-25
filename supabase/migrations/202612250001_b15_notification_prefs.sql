-- B15: Per-user notification preferences (SPEC S15)
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS notification_prefs jsonb NOT NULL DEFAULT '{
    "missing_dpr": true,
    "dpr_submitted": true,
    "dpr_away": true,
    "overdue_milestone": true,
    "delayed_activity": true,
    "notice_alert": true,
    "doc_revision": true,
    "channels": { "in_app": true, "email": true, "push": false }
  }'::jsonb;
