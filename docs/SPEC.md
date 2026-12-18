# SiteTrack – Final Specification (Part B of the Master Build Kit)

## S1. Product Summary
SiteTrack is a phone-first app for the consultant's site supervision staff. The inspector opens project documents (Drawings and BOQ first), tracks BOQ activities against site measurements, and submits a Daily Progress Report (DPR) in about two minutes, with geofenced check-in and geotagged photos.

| Item | Decision |
|---|---|
| Primary user | Consultant resident engineer or site inspector, on a phone at site |
| Other users | Project manager, viewer (read-only) |
| Platform | Installable web app (PWA), mobile-first, works on weak internet |
| Language | English only in v1 |
| Design rule | If a feature does not help supervise work at site today, it is not in v1 |

## S2. Roles
| Role | Can do |
|---|---|
| Admin / Project Manager | Create projects, invite users, see everything, export reports, delete documents |
| Consultant (inspector / RE) | Upload documents, edit tracking sheet, enter quantities, submit DPRs |
| Viewer | Read dashboards, documents and reports |

Users see only projects they are invited to.

## S3. Navigation
Floating pill bottom bar with five tabs: **Home**, **Project Data**, **Progress**, **Daily report (DPR)**, **More**. The active tab has an orange gradient background. A prominent "Start Today's DPR" button sits on Home.

## S4. Design System (Match the Pictures in /design)
| Element | Value |
|---|---|
| Style | Soft, spacious cards in the style of a Dribbble construction app; warm cream and orange |
| Background | Gradient from `#FFFAF4` to `#FBE3CF` |
| Cards | White, 24 px radius, shadow `0 8px 22px rgba(214,128,60,.13)` |
| Primary orange | Gradient `#F8B04A` to `#EE8A22`; deep orange `#EE7A2B` to `#DC5A1E` |
| Dark | Navy `#0F2A43` for the logo tile; text `#2B2420`; muted text `#7A6E66` |
| Neutral | Grey `#E4DAD0` and `#F4EEE8` |
| Font | Manrope (500, 700, 800). Body at least 14 px; KPI numbers 30–52 px |
| Progress bar | Diagonal hatched stripes: orange `repeating-linear-gradient(135deg,#F59A23 0 4px,#FCDDB0 4px 8px)` for done, grey stripes for remaining, with a dark "today" marker |
| Icon tiles | 44 px rounded squares, white, soft shadow; stroke icons only |
| Touch targets | At least 44–48 px |
| Small text on orange | Dark `#2B2420`, never white (white only for numbers 24 px or larger) |
| Logo | Three rising amber bars on a navy rounded tile with a dotted trend line ending in a location pin; wordmark "SiteTrack" ("Site" in navy, "Track" in dark amber `#B45F06`) |

**Status colours (always with an icon and a text label):**

| Status | Chip colour | Rule |
|---|---|---|
| Not started | `#E4DAD0` grey | No progress recorded |
| In progress | `#CFE0FA` blue | Progress recorded and not behind plan |
| Delayed | `#FFD27A` amber | Behind planned % by 10 points or more |
| Critical | `#FFC9B8` red-orange | Behind by 20 points or more, or past finish date and incomplete |
| On hold | `#DCD0F5` purple | Set manually with a reason |
| Completed | `#CBEBD6` green | 100% of BOQ quantity recorded |

The 10-point and 20-point thresholds are settings the admin can change.

## S5. Screens

### S5.1 Home (dashboard)
1. Header: logo and name, notification bell, user avatar.
2. Project card: project and site name, **overall progress %** in large type, end date, "behind plan" days, hatched progress bar with today marker, date picker button.
3. **Project Data shortcuts** at the top: big buttons for **Drawings** and **BOQ** (with file count and revision), each opening the latest file in one tap, also offline.
4. **Start Today's DPR** button (full width, orange).
5. Activity tiles: Completed, Delayed, Remaining counts.
6. Later in the same screen (below the fold): donut of activity statuses, horizontal bars of progress per work section, small weekly progress line, last five updates.

### S5.2 Project Data (document library)
- Search box, category chips, pinned cards (Drawings and BOQ), recent documents list with file type and result tags (for example Pass on test reports), upload button.
- **11 categories:** Drawings, BOQ, LOA, Administrative Approval, Technical Sanction, PC-I, IPCs, Progress Reports, Test Reports, Inspection Reports, Other.
- Upload: camera scan (multi-page to PDF), gallery or file picker; PDF, JPG/PNG, Excel, Word; 25 MB max per file. Required: category and title. Optional: document number, date, revision, remarks.
- Viewer with pinch-zoom, page thumbnails and text search for text PDFs.
- Pinned documents (star) are saved on the phone for offline use. Drawings and BOQ for the user's sites are pinned automatically on Wi-Fi.
- A new upload with the same title offers "Replace as new revision"; old revisions stay in history.
- Submitted DPR PDFs are filed automatically under Progress Reports.
- Only Admin can delete; every upload, replace and delete is logged.
- Test Reports carry a Pass/Fail field. IPCs carry an IPC number and amount.

### S5.3 Progress (tracking sheet)
Status counters at the top (Not started, In progress, Delayed, Done; tapping filters), then one table.

| Column | Meaning |
|---|---|
| S.No | Row number |
| Activity | Short site-friendly name, fixed on the left while swiping |
| Unit | cum, sqm, rft, kg, nos |
| BOQ qty | Total BOQ quantity for the activity |
| Done to date | Executed quantity so far |
| Today measured | Orange input box for today's measured quantity |
| % | (Done to date + Today measured) ÷ BOQ qty |
| Status | Coloured chip as in S4 |

There is no Balance column. The table scrolls sideways on a phone. A button "Save today's quantities" saves entries. Each activity also has two shortcuts: "BOQ lines" (the original description, quantity and rate) and "Drawings" (latest drawings linked to it).

**Tracking sheet rules:**
- Built automatically from the confirmed BOQ, one row per activity with a simple name (for example "PCC under footing"). Several BOQ items can belong to one activity.
- The inspector can add, rename, delete, merge, split and reorder activities. An activity not in the BOQ can be added and is marked "extra".
- An activity with recorded progress cannot be deleted, only archived with a reason. Every change is logged.
- Every BOQ line belongs to an activity; unassigned lines show in a warning so totals always match the BOQ.
- Cumulative quantity cannot exceed the BOQ quantity without a typed reason.
- Earned value = cumulative quantity × BOQ rate. Project progress % = sum of (activity % × weight); weight defaults to the activity's share of BOQ amount.
- Planned % comes from planned start and finish dates (straight line), editable by the inspector or planner.

### S5.4 Today's DPR (one scrolling screen)
The inspector taps Today's DPR. The form opens in this order:

**Step 0 – Site check-in (automatic).** The app compares the phone's GPS with the site geofence (default radius 100 m, set per site). Inside: check-in time and coordinates are recorded. Outside: the inspector must give a reason and the report is flagged "submitted away from site". Works offline and syncs later. Banner: "Checked in 08:42 · inside site geofence".

1. **Header (auto-filled):** project name, site name, scope of work, report number, date and day.
2. **Weather and site status:** weather chips (sunny, cloudy, rain, fog, hot, cold; auto-suggested), site status (working, partially working, stopped; reason if stopped).
3. **Activities in progress (table):** S.No, Activity in progress, Skilled labour, Unskilled labour, Material available, Equipment. Labour, material and equipment are entered per activity only, not in separate sections. Activities are suggested from yesterday and chosen from the tracking sheet. Material and equipment show coloured tags (green available, amber low, red breakdown). A button adds an activity from the tracking sheet. The table scrolls sideways.
4. **Today's totals (end of the DPR):** total skilled labour, total unskilled labour, materials available (with low items marked) and equipment status. These are calculated from the table.
5. **Quantities done today (table):** S.No, Activity, Unit, BOQ qty, Done to date, Today measured, %. A button "Open tracking sheet" opens the full sheet. Entries here update the tracking sheet and progress automatically, so quantities are entered in one place.
6. **Photos:** camera button; each photo is stamped with GPS, date and time, with a caption and optional activity tag.
7. **Tomorrow's plan:** activities planned and a short note.
8. **Issues and hindrances:** type (material, labour, weather, drawings, payment, access, other), description, who must act; text or voice note.
9. **Notices to contractor:** notice text, reference, deadline, status (new, repeated, closed). Open notices carry over until closed.
10. **Sign-off:** inspector name (auto), finger signature, "Sign and submit DPR".

**On submit:** build a PDF in the consultant's company layout (the user uploads one sample, for example Armaco's format), file it under Project Data > Progress Reports, update the dashboard. Drafts save automatically and work offline. A "Copy yesterday's report" button prefills activities, labour, material and equipment.

Status flow: Draft, Submitted. Submitted DPRs are locked; changes need "Reopen" by Admin and are logged.

### S5.5 More
- **Project info:** name, code, employer, consultant, contractor, scope of work, site address and coordinates, geofence radius, contract value, budgeted cost, start and end dates.
- **Milestones:** title, due date, linked activities, status (automatic from progress), overdue highlight.
- **Team:** name, role, organisation, phone (tap to call), assigned duties.
- **Settings:** profile, notifications, export data, sign out.

## S6. BOQ Import (Excel, PDF or Photo)
1. The inspector uploads the BOQ (Excel, text PDF, scanned PDF or photos of pages).
2. The app extracts, for every row: item number, **exact description (copied word for word)**, unit, quantity, rate, amount, and the section heading above it.
3. Results appear in an editable table beside the original page or image. Tapping a row highlights its source. Doubtful cells are highlighted; OCR results are always reviewed.
4. Automatic checks: quantity × rate = amount; section subtotals and grand total match the source; units normalised (cum, sqm, rft, kg, nos) with the original kept.
5. The user corrects any cell and confirms. **Nothing is saved to tracking until confirmed.**
6. The confirmed BOQ is stored as a revision and becomes the tracking sheet (S5.3).
7. Targets for testing: at least 95% of rows correct without edits on clean Excel and text PDFs; at least 90% of cells correct on clear photos.

## S7. Offline Behaviour
- Pinned documents open offline.
- DPR drafts, check-in, quantities and photos are saved on the phone and sync when the internet returns, using a unique ID per record so nothing is duplicated.
- A clear sync indicator is visible. If the same text is edited twice, both versions are kept for the user to choose.

## S8. Data Model (Tables)
| Table | Key fields |
|---|---|
| organisations | id, name |
| users | id, org_id, name, email, role |
| projects | id, org_id, name, code, employer, consultant, contractor, scope, contract_value, budget, start, end |
| sites | id, project_id, name, lat, lng, geofence_radius_m |
| project_members | project_id, user_id, role |
| documents | id, project_id, category, title, doc_no, revision, doc_date, file_url, pinned, uploaded_by |
| boq_revisions | id, project_id, file_url, revision, status |
| boq_items | id, project_id, revision_id, item_no, description, unit, qty, rate, amount, activity_id |
| activities | id, project_id, name, section, weight, planned_start, planned_finish, status, is_extra, archived |
| progress_entries | id, activity_id, entry_date, qty, percent, note, dpr_id, entered_by |
| dprs | id, project_id, site_id, date, report_no, weather, site_status, notes, tomorrow_plan, status, pdf_url, checkin_time, checkin_lat, checkin_lng, checkin_ok |
| dpr_activity_rows | id, dpr_id, activity_id, skilled, unskilled, materials_json, equipment_json |
| photos | id, dpr_id, activity_id, file_url, lat, lng, taken_at, caption |
| issues | id, dpr_id, type, description, owner |
| notices | id, project_id, text, reference, deadline, status |
| milestones | id, project_id, title, due_date, status |
| staff | id, project_id, name, role, organisation, phone, duties |
| audit_log | id, user_id, action, entity, entity_id, timestamp |

Every table with project data includes `project_id` and uses row-level security so a user only sees projects they belong to.

## S9. Security and Privacy
- HTTPS, secure login with email verification, role checks in the API and in the database.
- Private file storage with expiring links for documents and photos.
- Audit log of uploads, deletes, edits to progress and DPR reopen.
- Location is collected only at check-in and when a photo is taken, never continuously; a consent screen explains this. Privacy policy and terms published before launch.
- AI calls are logged, never auto-approve progress, and can be turned off.

## S10. Acceptance Criteria (MVP)
1. A consultant reaches Drawings or BOQ within two taps of opening the app.
2. All 11 document categories accept uploads; pinned documents open without internet.
3. An uploaded BOQ is extracted into a table whose total matches the source; any cell can be corrected before confirming.
4. The tracking sheet shows every activity with the right status colour; activities can be added and deleted without breaking BOQ totals.
5. Opening Today's DPR at site records a check-in inside the geofence and flags one outside it.
6. A DPR with three photos is submitted in under two minutes after first use; its PDF appears in Progress Reports.
7. Quantities typed in the DPR update the tracking sheet, % and status.
8. Totals at the end of the DPR equal the sum of the table rows.
9. The Home dashboard shows progress %, activity counts, and charts built from real data.
10. Users see only projects they were invited to, proven by automated tests.

## S11. Parked for After Launch
Approval chain (contractor, consultant, employer), AI photo analysis, S-curve and Gantt, variation orders, IPC preparation tool, multi-project portfolio dashboard, WhatsApp/SMS alerts, subscription billing (prompt B17), tenant branding beyond the logo, Urdu and other languages, Primavera/MS Project import, monthly attendance reports, contractor staff check-in.

## S12. Open Decisions (Defaults Used Until You Decide)
1. Do the contractor's own staff check in too? Default: no, only the consultant.
2. Does an employer approve progress in v1? Default: no, the consultant's entry is final.
3. Delay thresholds: 10 and 20 points. Change in settings.

## S13. Web Dashboard (Desktop) for Managers and Admins
The same app also works as a professional web dashboard on a computer. Same colours, fonts, cards and status chips as the phone app (S4). No desktop pictures exist yet, so the agent builds the desktop layout in the same style and shows it to you for approval before connecting data.

**Layout (screen width 1024 px and above):** left sidebar (Dashboard, Projects, Project Data, Progress, DPR Reports, Team, Reports, Settings), top bar with project switcher, search, notifications and user avatar, content in a card grid. Below 1024 px the layout becomes the phone layout.

| Page | Contents |
|---|---|
| Portfolio dashboard | KPI cards (projects, sites, average progress, delayed sites, DPRs submitted today vs expected, open notices); map of all sites coloured by status; project table with progress bar, status and last DPR date; filters by project, district, status and date |
| Project dashboard | Progress %, days behind plan, status donut, progress-by-section bars, weekly progress line, milestones, recent DPRs, open issues and notices, documents summary |
| DPR Reports | Table of all DPRs: date, site, author, check-in result (inside / away from site), site status, skilled and unskilled totals, PDF link; filters; list of sites with missing DPRs; export |
| Progress (tracking sheet) | The S5.3 table, wider, with inline editing, filters and export to Excel and PDF |
| Project Data | Same 11 categories as a list or grid with a preview pane, bulk upload and revision history |
| Team | Invite users, set roles, assign duties and sites, disable users |
| Reports | Export tracking sheet, weekly and monthly progress report (compiled automatically from submitted DPRs), document register |
| Settings | Organisation profile and logo (used on PDFs), delay thresholds, default geofence radius, DPR PDF template upload |

Viewers see everything read-only. Consultants see their own projects. Admins see everything in their organisation.

## S14. SaaS Layer (Professional Multi-Organisation Product)
- **Organisation sign-up and onboarding:** a new company signs up, verifies email, and a short wizard asks for organisation name and logo, first project, and team invitations.
- **Tenant isolation:** every record carries `org_id` and, where relevant, `project_id`; row-level security in the database enforces that one organisation can never read another's data.
- **Plans (after launch):** Free trial, Standard, Professional. Limits on projects, users and storage. Start with a free trial and manual activation; automatic payments are prompt B17.
- **Usage metering:** count projects, users and storage per organisation.
- **Super-admin console (owner only, separate route):** list organisations, plan and usage, disable or enable an organisation, impersonate a user (always logged), post announcements.
- **Branding:** organisation logo and name appear on DPR and report PDFs.
- **Data rights:** an organisation can export all its data; deletion within 30 days of account closure.
- **Legal and support:** Terms, Privacy Policy, consent screen, support email link.

## S15. Notifications and AI Details
**Notifications** (in-app, email, phone push; each user can switch types off):
1. DPR missing by a set time (default 5 pm, set per project)
2. DPR submitted
3. DPR submitted away from site
4. Milestone overdue
5. Activity became Delayed or Critical
6. New notice to contractor, or deadline reached
7. New document revision uploaded

**AI in v1 (small and safe):**
- BOQ extraction and suggested simple activity names, always a draft the user confirms.
- Optional DPR text clean-up and a short daily summary for managers.
- AI never approves progress, never changes numbers silently, every call is logged, the provider can be replaced, and an organisation can switch AI off.
- Photo analysis and delay prediction stay parked (S11).

## S16. Quality Rules and Additional Acceptance Criteria
**Screen states:** every screen has a friendly empty state with one clear action, loading placeholders, plain-language error messages, an offline banner, a confirmation before any delete, and a 5-second undo where possible.

**Accessibility:** text contrast meets WCAG AA; status is shown by colour plus icon plus text; body text at least 14 px; every button and input has a label.

**Performance:** pages open in under 3 seconds on 4G; BOQ import of 5,000 rows completes in under 60 seconds in the background with a progress bar; photos are compressed to about 800 KB.

**Browsers:** Android Chrome, iOS Safari 15 and above, current desktop Chrome, Edge and Firefox.

**Additional acceptance criteria (in addition to S10):**
- A manager opens the web dashboard on a computer and sees the portfolio dashboard, the DPR Reports table and the missing-DPR list with real data.
- A new organisation can sign up, complete onboarding and invite a colleague.
- The super-admin can see all organisations and disable one, and the action is logged.
- Every page works at 390 px (phone) and 1280 px (desktop) without sideways page scrolling, except the wide tables.
