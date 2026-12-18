# SiteTrack – Step-by-Step Build Plan (Part C of the Master Build Kit)

## How to use each step
1. Open a **new chat** in Antigravity.
2. Choose the model named in the step (Opus or Sonnet).
3. Copy the prompt exactly. Replace nothing unless it is in [square brackets].
4. If the agent shows a plan, read it and answer "Approved" or give corrections.
5. Test with the **Done when** line. If it passes, say: "Commit this with a clear message." If not, send a screenshot and one sentence about what is wrong.
6. Only then move to the next step.

### Three prompts to keep handy

```
Undo: Restore the last commit for the files you just changed and re-apply only this fix: [fix].
```

```
Error: Explain this error in simple words and fix only this error. Do not change anything else. [paste error]
```

```
Compare: Open the app at 390 px width and compare it with design/[screen].png. List every difference, then fix them without changing anything else.
```

## How to Ask for Changes Later (Change Control)
```
Change request: [describe the change in plain words].
First update docs/SPEC.md and add one line to docs/CHANGELOG.md (date, what changed, why).
Show me the spec change and wait for my approval.
Then change only the code needed. If a screen changes, tell me which picture in /design must be updated.
Run the app, test it, and tell me how to check it.
```

**Approval gates:** the agent must stop after every step and wait for "Approved". The agent must not start Phase 2 (backend) until the user writes **FRONTEND APPROVED**.

---

## Phase 0 – Setup

### 0.1 Create the project (Sonnet)
```
Create a new Next.js project (TypeScript, Tailwind CSS, App Router) called sitetrack in this folder.
Set up Git and help me push it to a new private GitHub repository.
Explain each command you run in one simple sentence.
If the project already contains docs/SPEC.md, AGENTS.md and /design, keep them untouched.
```
**Done when:** `npm run dev` opens a starter page in the browser and the code is on GitHub.

### 0.2 Check the kit (Sonnet)
```
Read AGENTS.md and docs/SPEC.md. Confirm in 10 lines or fewer what you understood:
the 5 tabs, the 11 document categories, the tracking table columns and the DPR sections.
Do not write code.
```
**Done when:** the summary matches the spec. If something is wrong, tell the agent which section to re-read.

---

## Phase 1 – Front End With Sample Data (Design Frozen at the End)
Rule for all of Phase 1: screens use fake data from one file, `/data/mock.ts`. No database yet.

### F0 – Front-end plan (Opus)
```
Read docs/SPEC.md (S3 to S5) and every picture in /design.
Do not write code yet. Give me:
1. The shared components list (cards, icon tile, chips, hatched progress bar, KPI card, bottom bar, tables, bottom sheet, counters).
2. The folder structure.
3. The build order for the front end.
Use a single mock data file at /data/mock.ts. Keep it short and wait for my approval.
```
**Done when:** you understand the plan and reply "Approved".

### F1 – Design system and app shell (Sonnet)
```
Build the design system from docs/SPEC.md section S4: colours, Manrope font, card, icon tile, status chips,
hatched progress bar, buttons, table style, and the floating 5-tab bottom bar (Home, Project Data, Progress, Daily report, More).
Create placeholder pages for the 5 tabs. Create /data/mock.ts with sample data for one project.
Match design/ pictures exactly. Mobile-first at 390 px.
```
**Done when:** five tabs navigate on your phone-size browser and the colours match the pictures.

### F2 – Home screen (Sonnet)
```
Build the Home screen exactly like design/home.png using mock data (SPEC S5.1):
header, project card with big progress % and hatched bar with today marker, Drawings and BOQ shortcut buttons,
Start Today's DPR button, Completed/Delayed/Remaining tiles, then below: status donut, progress-by-section bars and last updates.
Do not change the design.
```
**Done when:** Home looks like the picture; the DPR button opens the DPR page.

### F3 – Project Data screen (Sonnet)
```
Build the Project Data screen exactly like design/project-data.png (SPEC S5.2):
search box, category chips for all 11 categories, pinned Drawings and BOQ cards, recent documents list with PDF and Pass/Fail tags, upload button.
Use mock data. Add a simple document viewer page that opens a sample PDF with zoom.
```
**Done when:** chips filter the list and a sample PDF opens and zooms.

### F4 – Progress (tracking sheet) screen (Sonnet)
```
Build the Progress screen like design/progress.png (SPEC S5.3).
Status counter chips at the top that filter the table.
Table columns exactly: S.No, Activity (fixed on the left when scrolling sideways), Unit, BOQ qty, Done to date,
Today measured (orange input box), %, Status. No Balance column.
The % is (Done to date + Today measured) / BOQ qty. Status chip colours and rules from SPEC S4.
Add buttons: add activity, rename, delete (archive if it has progress), merge, reorder. A "Save today's quantities" button.
Each row has shortcuts "BOQ lines" and "Drawings". Use mock data and keep changes in memory only.
```
**Done when:** typing a quantity changes % and status colour immediately, and you can add and delete an activity.

### F5 – Today's DPR screen (Opus for layout logic, then Sonnet for polish)
```
Build Today's DPR as one scrolling screen like design/dpr.png (SPEC S5.4), in this order:
check-in banner (static for now), auto-filled header, weather and site status chips,
activities-in-progress table with columns S.No, Activity in progress, Skilled, Unskilled, Material available, Equipment (swipe sideways),
"Today's totals" block at the end (total skilled, total unskilled, materials available, equipment) calculated from the table,
quantities table (S.No, Activity, Unit, BOQ qty, Done to date, Today measured, %) with an "Open tracking sheet" button,
photos button, tomorrow's plan, issues, notices to contractor, signature and "Sign and submit DPR".
Labour, material and equipment are entered only in the activities table, not in separate sections.
Totals must recalculate when the table changes. Use mock data.
```
**Done when:** changing a skilled-labour number changes the total; the quantities table matches the tracking sheet rows.

### F6 – More tab and BOQ import screens (Sonnet)
```
Build the More tab (SPEC S5.5): project info, milestones, team, settings, with simple forms.
Build the BOQ import screens (SPEC S6) with mock data: upload step, then an editable review table showing
item number, description, unit, quantity, rate, amount, with doubtful cells highlighted, a totals check, and a Confirm button.
Use the same design style. No real extraction yet.
```
**Done when:** you can click through More and the BOQ review screen and edit a cell.

### F7 – Installable app and deploy (Sonnet)
```
Make the app installable (PWA): app name SiteTrack, icon from design/logo.png, theme colour, standalone display.
Then help me deploy to Vercel and give me the live link. Explain each step simply.
```
**Done when:** you open the link on your phone, add it to the home screen, and every screen works.

### F7b – Web dashboard layout for desktop (Opus plan, then Sonnet)
```
Read docs/SPEC.md section S13. There are no desktop pictures, so first propose (in words and a simple layout sketch) the desktop layout
in the same style as the phone app: sidebar, top bar, card grid, and the 8 pages listed in S13. Wait for my approval.
Then build the desktop layout with mock data, reusing the same components and colours. Below 1024 px it must show the phone layout.
Pages: Portfolio dashboard (KPI cards, site map placeholder, project table), Project dashboard, DPR Reports table with filters and a missing-DPR list,
Progress (wide table), Project Data (list and preview pane), Team, Reports, Settings.
Do not change the phone screens.
```
**Done when:** at 1280 px the dashboard looks professional and consistent with the phone app, and the phone screens are unchanged.

### F7c – Screen states and accessibility pass (Sonnet)
```
Read docs/SPEC.md section S16. Add empty states, loading placeholders, plain error messages, an offline banner and delete confirmations to every screen, phone and desktop. Check text contrast and labels. Do not change the design otherwise.
```
**Done when:** every screen shows a friendly empty state when mock data is removed.

### F8 – Design check and freeze (Opus)
```
Open every screen at 390 px and compare with the pictures in /design.
List every visual difference and every place where SPEC S5 is not followed.
Fix only those items.
Then create a Git tag called frontend-v1.
```
**Done when:** you approve every screen on your phone. From now on the design does not change unless you decide.

**Approval gate:** review every phone and desktop screen yourself. When you are fully happy, write to the agent: **FRONTEND APPROVED**. Without that message the agent must not start Phase 2.

---

## Phase 2 – Backend (Replace Fake Data With Real Data)
Rule for all of Phase 2: the screens already exist. Connect them to real data; do not redesign.

### B0 – Backend plan and database design (Opus)
```
Read docs/SPEC.md sections S2, S6, S7, S8, S9 and the current front end.
Do not code yet. Produce:
1. The Supabase database design (all tables in S8) with relations.
2. Row-level security rules so a user only sees projects they belong to, by role (Admin, Consultant, Viewer).
3. File storage plan for documents and photos (private, expiring links).
4. The build order of backend features.
Explain in simple words. Wait for my approval.
```
**Done when:** you approve the plan.

### B1 – Create the database (Sonnet)
```
Create the Supabase tables and security rules exactly as in the approved plan.
Tell me which keys I must copy from my Supabase dashboard and where to paste them (a hidden .env.local file).
Create a script that adds the sample data from /data/mock.ts for testing.
```
**Done when:** tables appear in Supabase and test data loads.

### B2 – Login, roles and projects (Sonnet)
```
Add sign-up, login with email verification, logout, and roles (Admin, Consultant, Viewer).
Add create project, invite a colleague by email, and project switcher.
Project info, sites (with coordinates and geofence radius), milestones and team in the More tab must save to the database.
Write automated tests proving user A cannot see user B's projects.
```
**Done when:** two test users each see only their own projects, and project info saves and reloads.

### B3 – Project Data library (Sonnet)
```
Connect the Project Data screen to real storage (SPEC S5.2): upload (camera, gallery, file picker), category and title required,
viewer, pin for offline, replace as new revision, search and filters, audit log, only Admin can delete.
Files must be private with expiring links. Keep the design unchanged.
```
**Done when:** a drawing uploads, opens, works offline after pinning, and a Consultant cannot delete it.

### B4 – BOQ import from Excel (Opus)
```
Implement BOQ import from Excel (SPEC S6). Extract item number, exact description (word for word), unit, quantity, rate, amount and section heading.
Show the results in the existing review table beside the source. Run the checks: quantity x rate = amount, section and grand totals vs source,
unit normalisation (keep original unit). Nothing is saved to tracking until I press Confirm. Store each BOQ as a revision.
Test with the files in /samples and report the accuracy for each file.
```
**Done when:** your clean Excel BOQ total matches the source total and any cell can be corrected.

### B5 – BOQ import from PDF and photos (Opus)
```
Add BOQ import from text PDF, scanned PDF and photos using OCR or a vision model behind a replaceable provider layer.
Same review table and same checks as the Excel import. Highlight low-confidence cells. Always require my confirmation.
Test with the PDF and photo files in /samples, show the extracted table beside the original, and report accuracy.
Targets: at least 90% of cells correct on clear photos.
```
**Done when:** a photo of a BOQ page produces a reviewed table with correct totals after your corrections.

### B6 – Tracking sheet from BOQ (Sonnet)
```
When a BOQ is confirmed, create the tracking sheet automatically (SPEC S5.3): one row per activity with a simple site-friendly name,
linked BOQ lines, weights by BOQ amount, planned start and finish.
Connect the existing Progress screen: add, rename, delete or archive, merge, split and reorder activities; save Today measured quantities;
calculate %, status colours and earned value exactly as in the spec. Unassigned BOQ lines show a warning.
```
**Done when:** confirming a BOQ creates the table, typing a quantity saves and changes % and colour, and BOQ totals still match.

### B7 – DPR save, photos and totals (Sonnet)
```
Connect Today's DPR to the database (SPEC S5.4): auto-fill project, site, scope and report number; save drafts automatically;
activities table rows, totals at the end, quantities table linked to progress entries (typing there updates the tracking sheet),
photos with GPS, date and time stamps and captions, tomorrow's plan, issues, notices (open notices carry over), signature and submit.
Copy yesterday's report button. Submitted DPRs are locked; only Admin can reopen with a logged reason.
```
**Done when:** a DPR with three photos saves, the totals equal the table sums, and quantities appear in the tracking sheet.

### B8 – Geofenced check-in (Opus)
```
Implement the site check-in when Today's DPR opens (SPEC S5.4 Step 0).
Compare the phone's GPS with the site's geofence (default 100 m, set per site). Inside: record time and coordinates and show the green banner.
Outside: require a reason and flag the report "submitted away from site".
Reject poor GPS accuracy politely and offer a retry.
Flag suspicious location data (mock-location flags, impossible jumps).
Collect location only at check-in and photo capture, and add a consent screen.
Works offline and syncs later using the original time. Write tests for inside, outside, offline and poor accuracy.
```
**Done when:** at the site it passes; 500 m away it asks for a reason and the DPR is flagged.

### B9 – DPR PDF in company format (Opus)
```
Generate the DPR as a PDF when it is submitted. Match the layout of the sample in /samples/dpr-sample (the consultant's company format).
Include header, weather, site status, activities table, totals, quantities, photos, issues, notices and signature.
Save it to storage and add it automatically to Project Data > Progress Reports.
```
**Done when:** the PDF looks like your company sample and appears in Progress Reports.

### B10 – Home dashboard with real data (Sonnet)
```
Connect the Home screen to real data: overall progress %, end date and days behind plan, document counts and revisions,
activity counts by status, donut chart, progress-by-section bars, weekly progress line, last five updates.
Numbers must match the tracking sheet. Keep the design unchanged.
```
**Done when:** Home numbers match the Progress table after you change a quantity.

### B11 – Offline mode and sync (Opus)
```
Implement offline behaviour (SPEC S7): pinned documents open offline; DPR drafts, check-in, quantities and photos are stored on the phone
and sync later with unique IDs so nothing is duplicated; show a clear sync indicator; if the same text is edited twice, keep both versions
for the user to choose. Write tests for create offline then sync, and for a failed sync that retries.
```
**Done when:** with airplane mode on you complete a DPR, turn it off, and the DPR appears once, complete.

### B12 – Milestones, notifications and exports (Sonnet)
```
Milestones: status calculated automatically from linked activities, overdue highlight.
Notifications: in-app list for missing DPR by a set time, overdue milestone, delayed or critical activity.
Export the tracking sheet to Excel and PDF.
```
**Done when:** a milestone turns green when its activities complete and exports open correctly.

### B13 – Organisation sign-up, onboarding and user management (Sonnet)
```
Read docs/SPEC.md section S14. Implement organisation sign-up with email verification and the onboarding wizard
(organisation name and logo, first project, invite team). Add Team and Settings pages that work: invite, role change, disable user,
delay thresholds, default geofence radius, DPR template upload, logo shown on PDFs.
Ensure every record carries org_id and that tests prove one organisation cannot read another's data.
```
**Done when:** a brand-new organisation can sign up, finish onboarding and invite a colleague, and the isolation tests pass.

### B14 – Web dashboard connected to real data (Sonnet)
```
Connect the desktop pages (SPEC S13) to real data: portfolio dashboard KPIs, site map coloured by status, project table,
project dashboard, DPR Reports table with filters, missing-DPR list, Reports page.
Add the weekly and monthly progress report compiled automatically from submitted DPRs (PDF and Excel) using the organisation logo.
Keep the design unchanged.
```
**Done when:** a manager on a computer sees real numbers that match the phone app and can download a weekly report.

### B15 – Notifications and optional AI summary (Sonnet, Opus for the AI part)
```
Implement the notifications in SPEC S15 (in-app, email and phone push) with per-user switches and a project setting for the DPR deadline time.
Then add the optional AI features from S15: DPR text clean-up and a short daily summary for managers, behind a provider layer,
logged, never changing numbers, and switchable off per organisation.
```
**Done when:** a missing DPR at the deadline creates a notification, and turning AI off removes the summary.

### B16 – Super-admin console and usage metering (Sonnet)
```
Build the owner-only super-admin console (SPEC S14): list organisations with plan and usage (projects, users, storage),
disable or enable an organisation, impersonate a user with a logged audit entry, post an announcement.
Protect it so only my account can open it.
```
**Done when:** only your account opens the console, and disabling an organisation blocks its users.

### B17 – Plans and payments (Opus plan, then Sonnet; do after beta)
```
Read docs/SPEC.md section S14. Do not code yet. Propose how to add plans (Free trial, Standard, Professional) with limits on projects, users
and storage, and payment through Stripe, plus a simple manual-invoice option for customers who cannot pay by card.
Include trial expiry, upgrade and downgrade, failed payment handling, and invoices. Wait for my approval, then build it.
```
**Done when:** a test organisation upgrades, hits a limit, and sees a clear upgrade message.

---

## Phase 3 – Test, Secure, Launch

### T1 – Security and permission review (Opus)
```
Review the whole project for security problems: access control between projects and roles, file access and expiring links,
keys in code, input validation, upload limits and file types, audit log coverage, location and photo privacy.
List the issues in simple words with severity, then fix the serious ones and re-test.
```
**Done when:** no serious issues remain and the permission tests pass.

### T2 – Acceptance test (Opus)
```
Go through the acceptance criteria in docs/SPEC.md section S10 one by one.
For each, tell me PASS or FAIL with proof (what you tested). Fix the failures one at a time.
```
**Done when:** all 10 criteria show PASS.

### T3 – Real-site beta (you)
1. Install the app on 2 or 3 colleagues' phones.
2. Use it at a real site for a week with a real BOQ.
3. Collect every problem in one list, then give it to Sonnet in one message.

### T4 – Launch preparation (Sonnet)
```
Add Terms of Service and Privacy Policy pages (mention location, photos and file storage), a short help page,
error tracking, a support email link, and help me connect my custom domain in Vercel and set up sign-up emails in Supabase.
```
**Done when:** the live domain works, emails arrive, and the legal pages are linked in the sign-up screen. Have a lawyer review the legal pages.

---

## Final Checklist Before Public Launch
- [ ] All 10 acceptance criteria pass (S10)
- [ ] Tested on real phones at a real site, including weak internet
- [ ] Permission tests and security review done
- [ ] Backups on and restore tested
- [ ] Terms, Privacy Policy and consent screen live
- [ ] Support contact visible
- [ ] Git tags created: frontend-v1 and backend-v1

## Credit-Saving Reminders
- One task per chat; new chat for every step.
- Opus for steps marked Opus; Sonnet for the rest.
- Refer to files ("SPEC S5.4") instead of pasting text.
- Send all corrections for a screen in one message.
- Commit after each working step; use the Undo prompt instead of long repair chats.
- If an error repeats three times, stop and use the Error prompt in a new chat.

---

## Master Prompt (Part D – paste once at the start of the build)
```
You are my senior full-stack developer and project manager. I am not a developer, so explain everything in simple words.
Read AGENTS.md, docs/SPEC.md and docs/BUILD_PLAN.md completely.

Build SiteTrack step by step in this order: Phase 0 (setup), Phase 1 (front end with sample data, phone and desktop web dashboard),
then Phase 2 (backend, SaaS layer and dashboard data), then Phase 3 (test and launch).

Rules:
1. Do one step of docs/BUILD_PLAN.md at a time, in order, using the model named in that step (if you cannot switch models, tell me which one to select).
2. At the start of each step, tell me the step name and show a short plan if the step is big. At the end, run the app, tell me what changed,
   how to test it, and show the "Done when" test. Then STOP and wait for me to say "Approved" before the next step.
3. Never change the design, features, wording or field names in docs/SPEC.md and /design unless I send a Change request
   (update SPEC.md and CHANGELOG.md first, ask approval, then change code).
4. Do not start Phase 2 until I write FRONTEND APPROVED.
5. Commit to Git after each approved step. Create tags frontend-v1 (after front-end approval) and backend-v1 (after Phase 2).
6. Change only the files needed. Never rewrite the whole project. Keep secrets out of the code.
7. If something is unclear or the spec has a gap, ask me one short question instead of guessing.
8. If the same error appears 3 times, stop and ask me.
9. Keep your messages short to save credits.

Start now with Phase 0, step 0.1.
```
