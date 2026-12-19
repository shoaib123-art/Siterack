-- SiteTrack test seed data (matches /data/mock.ts, idempotent via ON CONFLICT DO NOTHING)

INSERT INTO public.organisations (id, name, delay_threshold_pct, critical_threshold_pct, default_geofence_m)
VALUES ('11111111-1111-4111-8111-111111111111', 'National Engineering Corporation (Consultant)', 10, 20, 100)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.projects (
  id, org_id, name, code, employer, consultant, contractor, scope,
  contract_value, budget, start_date, end_date
) VALUES (
  '22222222-2222-4222-8222-222222222222',
  '11111111-1111-4111-8111-111111111111',
  'Primary School Reconstruction',
  'KP-HCIP-P08-S12',
  'PMU KP-HCIP, E&SE Department, Govt. of KP',
  'Sunjin Engineering JV National Engineering Corp.',
  'M/S Faisal Construction Company',
  'Rebuild 6 classrooms, washroom block, septic tank & boundary wall',
  122568644.00,
  119000000.00,
  '2026-09-01',
  '2027-03-30'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.sites (id, org_id, project_id, name, address, district, lat, lng, geofence_radius_m)
VALUES (
  '33333333-3333-4333-8333-333333333333',
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  'Site 12',
  'GPS Site 12, Tehsil Pabbi, District Nowshera',
  'Nowshera',
  34.0151,
  71.9747,
  100
) ON CONFLICT (id) DO NOTHING;

-- 12 tracking sheet activities from /data/mock.ts
INSERT INTO public.activities (
  id, org_id, project_id, sort_order, name, section, unit, boq_qty, rate, planned_start, planned_finish, status
) VALUES
  ('a0000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 1,  'Excavation for foundation', 'Earthwork',      'cum', 420,   850,    '2026-09-01', '2026-10-05', 'completed'),
  ('a0000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 2,  'PCC under footing',         'Foundation',     'cum', 60,    9200,   '2026-09-15', '2026-10-20', 'completed'),
  ('a0000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 3,  'Brick masonry in walls',    'Superstructure', 'cum', 600,   15000,  '2026-10-10', '2027-01-15', 'critical'),
  ('a0000004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 4,  'RCC columns',               'Superstructure', 'cum', 48,    21000,  '2026-10-01', '2026-12-10', 'completed'),
  ('a0000005-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 5,  'Plaster work',              'Finishing',      'sqm', 900,   450,    '2026-12-01', '2027-02-28', 'not_started'),
  ('a0000006-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 6,  'RCC columns shuttering',    'Superstructure', 'sqm', 320,   1150,   '2026-10-01', '2026-12-30', 'critical'),
  ('a0000007-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 7,  'Reinforcement steel',       'Superstructure', 'kg',  18000, 330,    '2026-10-01', '2027-01-10', 'critical'),
  ('a0000008-0000-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 8,  'RCC slab',                  'Superstructure', 'cum', 140,   21000,  '2026-11-05', '2027-01-20', 'critical'),
  ('a0000009-0000-4000-8000-000000000009', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 9,  'Flooring tiles',            'Finishing',      'sqm', 520,   2500,   '2027-01-10', '2027-03-05', 'not_started'),
  ('a0000010-0000-4000-8000-000000000010', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 10, 'Doors and windows',         'Finishing',      'nos', 36,    38000,  '2027-01-20', '2027-03-15', 'not_started'),
  ('a0000011-0000-4000-8000-000000000011', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 11, 'Boundary wall',             'External works', 'rft', 400,   5200,   '2026-10-15', '2026-12-25', 'critical'),
  ('a0000012-0000-4000-8000-000000000012', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 12, 'Septic tank',               'External works', 'nos', 2,     280000, '2026-11-01', '2027-01-05', 'critical')
ON CONFLICT (id) DO NOTHING;

-- Sample documents
INSERT INTO public.documents (
  id, org_id, project_id, category, title, doc_no, revision, doc_date, file_url, file_type, pinned, test_result, ipc_number, ipc_amount
) VALUES
  ('d0000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'IPCs',               'IPC No. 03',                          'IPC-03',        'Rev 1', '2026-12-12', 'seed/ipc-03.pdf',      'PDF', false, NULL,   'IPC-03', 3200000),
  ('d0000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Test Reports',       'Cube Test Report – Slab',             'TR-014',        'Rev 1', '2026-12-10', 'seed/cube-test.pdf',   'PDF', false, 'Pass', NULL,     NULL),
  ('d0000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Technical Sanction', 'Technical Sanction',                  'TS-2026-112',   'Rev 1', '2026-11-02', 'seed/tech-sanction.pdf','PDF',false, NULL,   NULL,     NULL),
  ('d0000004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'LOA',                'Letter of Acceptance',                'PMU/HCIP/5158', 'Rev 1', '2026-10-18', 'seed/loa.pdf',         'PDF', false, NULL,   NULL,     NULL),
  ('d0000005-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Drawings',           'Architectural & Structural Drawings', 'DWG-S12-SET',   'Rev C', '2026-12-05', 'seed/drawings-rC.pdf', 'PDF', true,  NULL,   NULL,     NULL),
  ('d0000006-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'BOQ',                'Bill of Quantities (BOQ)',            'BOQ-S12-R2',    'Rev 2', '2026-12-02', 'seed/boq-r2.pdf',      'PDF', true,  NULL,   NULL,     NULL)
ON CONFLICT (id) DO NOTHING;

-- Sample milestones & staff
INSERT INTO public.milestones (id, org_id, project_id, title, due_date, linked_activity_ids, status) VALUES
  ('b0000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Foundation & PCC complete', '2026-10-25', ARRAY['a0000001-0000-4000-8000-000000000001','a0000002-0000-4000-8000-000000000002']::uuid[], 'completed'),
  ('b0000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Columns & lintel level',    '2026-12-10', ARRAY['a0000003-0000-4000-8000-000000000003','a0000004-0000-4000-8000-000000000004','a0000006-0000-4000-8000-000000000006']::uuid[], 'critical'),
  ('b0000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Roof slab casting',         '2027-01-25', ARRAY['a0000007-0000-4000-8000-000000000007','a0000008-0000-4000-8000-000000000008']::uuid[], 'in_progress')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.staff (id, org_id, project_id, name, role, organisation, phone, duties) VALUES
  ('c0000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Engr. Shoaib Khan',  'Admin / PM',      'National Engineering Corp.', '+92 300 5550101', 'Overall supervision, IPC verification, and monthly progress reports'),
  ('c0000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Engr. Tariq Mahmood','Consultant (RE)', 'National Engineering Corp.', '+92 301 5550142', 'Daily site supervision, BOQ measurements, and DPR sign-off'),
  ('c0000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Bilal Ahmed',        'Site Inspector',  'National Engineering Corp.', '+92 333 5550198', 'Material cube tests, reinforcement checks, and geotagged photos')
ON CONFLICT (id) DO NOTHING;

-- Sample DPR-045 with activity rows, issue & notice
INSERT INTO public.dprs (
  id, org_id, project_id, site_id, date, report_no, weather, site_status, tomorrow_plan, status,
  checkin_time, checkin_lat, checkin_lng, checkin_ok
) VALUES (
  'f0000001-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333',
  '2026-12-18',
  'DPR-045',
  'Sunny',
  'Working',
  'Continue east wall brick masonry and complete shuttering for Column C5.',
  'draft',
  '2026-12-18T03:42:00Z',
  34.0151,
  71.9747,
  true
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.dpr_activity_rows (id, org_id, project_id, dpr_id, activity_id, skilled, unskilled, materials_json, equipment_json) VALUES
  ('e0000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'f0000001-0000-4000-8000-000000000001', 'a0000003-0000-4000-8000-000000000003', 8, 10, '[{"name":"Bricks","status":"available"},{"name":"Cement","status":"available"},{"name":"Sand","status":"available"}]'::jsonb, '[{"name":"Mixer","status":"working"}]'::jsonb),
  ('e0000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'f0000001-0000-4000-8000-000000000001', 'a0000002-0000-4000-8000-000000000002', 4, 6,  '[{"name":"Aggregate","status":"available"}]'::jsonb, '[{"name":"Vibrator","status":"breakdown"}]'::jsonb),
  ('e0000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'f0000001-0000-4000-8000-000000000001', 'a0000006-0000-4000-8000-000000000006', 5, 4,  '[{"name":"Timber","status":"available"},{"name":"Steel","status":"low"}]'::jsonb, '[]'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.notices (id, org_id, project_id, text, reference, deadline, status) VALUES
  ('01000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Replace defective concrete vibrator and maintain spare unit on site.', 'NTC-011', '2026-12-20', 'Repeated')
ON CONFLICT (id) DO NOTHING;
