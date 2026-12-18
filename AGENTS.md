# SiteTrack – Agent Rules

Project: SiteTrack, a mobile-first installable web app (PWA) for construction supervision by consultant staff.
Always read docs/SPEC.md before any task, and match the pictures in /design exactly.
Do NOT change the design, colours, layout, features, field names or wording unless I ask.
Stack: Next.js + TypeScript + Tailwind CSS, Supabase (Postgres, Auth, Storage), Vercel.
Language: English only. Mobile-first at 390 px wide. Buttons at least 48 px tall.
Work on ONE task at a time. Change only the files needed. Never rewrite the whole project.
Before any big task, show a short plan in simple words and wait for my approval.
After each task: run the app, fix errors, then tell me in simple words what changed and how to test it.
Commit to Git after each approved task with a clear message.
Never put passwords or keys in code; use environment variables.
Every database table must be protected so users see only projects they belong to.
AI output (BOQ extraction, summaries) is always a draft that the user must confirm.
If the same error repeats 3 times, stop and ask me.
<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
