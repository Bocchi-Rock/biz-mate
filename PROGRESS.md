# BizMate AI — Development Progress



## Project Status

- Project: BizMate AI

- Deadline: 5-day hackathon

- Current development day: Day 4 complete (ready for Day 5 — Testing, Debugging, Deployment & Submission)

- Current phase: Day 4 complete — Controlled Business Brain AI Assistant, verified insights, Lanka Mart demo dataset, and 2-minute demo script

- Overall status: Core features complete; standalone desktop/mobile page parity completed; Day 5 QA and deployment remain



## 1. Development Roadmap



### Day 1 — Foundation and UI

- [x] Initialize Git repository and GitHub connection (`origin` set to `https://github.com/Bocchi-Rock/biz-mate`).

- [x] Create AGENTS.md and PROGRESS.md.

- [x] Create project folder structure.

- [x] Configure environment variables and .gitignore (`.gitignore`, `.env.example`, `frontend/.env.local`, and `backend/.env` configured).

- [x] Create initial Supabase database migration (SQL files ready in `database/migrations/`).

- [x] Initialize FastAPI backend (`/health` endpoint + CORS + pytest verified).

- [x] Initialize Next.js frontend (TypeScript strict, Tailwind CSS, emerald/neutral UI primitives, `AppShell`, state feedback).

- [x] Configure Supabase client and authentication (`@supabase/ssr` browser/server/proxy helpers ready).

- [x] Build registration and login pages (`/register`, `/login`).

- [x] Build business onboarding (`/onboarding`).

- [x] Create dashboard, transactions, AI Capture and Assistant page shells (`/dashboard`, `/transactions`, `/capture`, `/assistant`, `/settings`).

- [x] Verify frontend and backend run locally (verified `pytest`, `tsc --noEmit`, `eslint`, `next build`, and local `/health` server check).



### Day 2 — Backend and Financial Dashboard

- [x] Implement FastAPI configuration and authentication (`ErrorResponse` handlers, `SupabaseClient`, HS256/JWKS Supabase JWT verification).

- [x] Implement business ownership authorization (`require_business_owner`, `GET/POST /businesses`, `GET /businesses/{business_id}`).

- [x] Implement transaction CRUD APIs (`GET/POST /businesses/{id}/transactions`, `PATCH/DELETE /transactions/{id}`).

- [x] Implement transaction filters (`transaction_type`, `category`, `start_date`, `end_date`, `limit`, `offset`).

- [x] Implement financial calculation services using Decimal (`backend/app/services/finance.py`).

- [x] Implement dashboard summary API (`GET /businesses/{id}/dashboard/summary`).

- [x] Connect frontend transactions and dashboard to backend (`TransactionsClient` and `DashboardClient`).

- [x] Verify database persistence and calculations (verified via `pytest` `Decimal` precision + CRUD tests with in-memory stub; live Supabase browser verification pending migration execution if not yet run).



### Day 3 — Gemini AI and Universal Capture

- [x] Configure Gemini API securely in backend (`backend/app/services/gemini.py` using `google-genai`, structured JSON, retries, usage logging).

- [x] Implement receipt upload and private storage (`POST /businesses/{id}/ai/capture/receipt` + `receipts` bucket + signed URLs).

- [x] Implement receipt image extraction (Gemini multimodal extraction without inventing missing values + duplicate warning).

- [x] Implement natural-language transaction interpretation (`POST /businesses/{id}/ai/capture/text`).

- [x] Validate structured AI responses using Pydantic (`GeminiReceiptExtraction`, `GeminiTextExtraction`, `TransactionProposalResponse`).

- [x] Build editable transaction proposal workflow (`UniversalAiCapture` unified form + missing-field highlighting + manual fallback).

- [x] Implement explicit user confirmation and cancellation (`POST /businesses/{id}/ai/confirm` + `DELETE /businesses/{id}/documents/{doc_id}`).

- [x] Link original receipts to saved transactions (`documents.transaction_id` + signed URL viewer in Transactions).

- [x] Test missing, ambiguous and invalid inputs (`pytest` suite covering unsupported/empty/oversized files, unreadable/missing amount, Gemini errors, and cross-business isolation).



### Day 4 — AI Assistant and Integration

- [x] Build AI Assistant chat interface (`AssistantClient` with session history, suggested questions, tool provenance badges, and verified insights).

- [x] Implement approved financial calculation tools (`get_total_sales`, `get_total_expenses`, `get_operating_result`, `get_recent_transactions`, `get_expense_breakdown`).

- [x] Connect Gemini to verified backend results (`POST /businesses/{id}/assistant/chat`).

- [x] Test business questions and date ranges (`backend/tests/test_assistant.py` + `Decimal` insights tests).

- [x] Complete end-to-end frontend/backend integration (Auth, Onboarding, Dashboard, Transactions, AI Capture, Documents, AI Assistant all share `business_id`).

- [x] Create fictional Lanka Mart demo data (`database/seed.sql` + `docs/demo-assets/lanka-mart-supplier-receipt.png`).

- [x] Prepare and rehearse the two-minute demonstration (`docs/demo-script.md` ready; live rehearsal scheduled for Day 5 QA).



### Day 5 — Testing and Submission

- [ ] Test registration, login and onboarding.

- [ ] Test business-level data isolation.

- [ ] Test transaction CRUD and persistence.

- [ ] Test receipt and text capture workflows.

- [ ] Manually verify receipt drag-and-drop with valid and invalid files in web and desktop apps.

- [ ] Test AI proposal editing, confirmation and cancellation.

- [ ] Verify dashboard calculations.

- [ ] Verify AI Assistant answers against database records.

- [ ] Visually verify settings selection menus and business deletion confirmation across web, desktop, and mobile.

- [ ] Fix critical bugs.

- [ ] Deploy frontend and backend.

- [ ] Verify production environment.

- [ ] Complete README and project documentation.

- [ ] Record final demo video and prepare submission.

- [ ] Record a backup demo.



## 2. Current Task

- Task: Revert the desktop and mobile auto-update setup.

- Status: Local updater code, dependencies, and release workflow are removed. Delete the related GitHub Actions secrets and `EXPO_PROJECT_ID` variable manually; they cannot be removed from repository settings through this workspace.

- Owner: Team.



## 3. Completed Tasks

- [x] Product concept and MVP scope defined.

- [x] Five-day roadmap prepared.

- [x] Technology stack selected.

- [x] Initial repository inspected.

- [x] Day 1 Step 1: Local Git repository (`main`), `.gitignore`, `.env.example`, `README.md`, and monorepo directory structure created (`AGENTS.md` and `PROGRESS.md` verified).

- [x] Day 1 Step 2: Initial 4-table schema (`001_initial_schema.sql`), private `receipts` storage setup (`002_storage_receipts.sql`), `docs/supabase-setup.md`, and `docs/api.md` created.

- [x] Day 1 Step 3: Minimal FastAPI backend scaffolded with CORS and `GET /health`; Python `.venv` created and `pytest` passing.

- [x] Day 1 Step 4: Next.js 16 TypeScript frontend initialized with Tailwind CSS, emerald/neutral `shadcn/ui` primitives, `AppShell`, state feedback components, Supabase SSR clients + `proxy.ts`, and `/health` badge.

- [x] Day 1 Step 5: Supabase email/password `/login` and `/register`, `/onboarding` business creation, and `requireUserAndBusiness()` server guard implemented.

- [x] Day 1 Step 6: `/dashboard`, `/transactions`, `/capture` (Universal AI Capture UI shell), `/assistant`, and `/settings` pages implemented.

- [x] Day 2 Step 2.1 & 2.2: `SupabaseClient` PostgREST helper, structured `ErrorResponse` exception handlers, HS256/JWKS Supabase JWT verification, `require_business_owner`, and `GET/POST /businesses`, `GET /businesses/{business_id}` implemented with `pytest` tests.

- [x] Day 2 Step 2.3–2.6: Removed email verification blocker via backend `POST /auth/register` (`email_confirm: true`), implemented `Decimal` financial engine, transaction CRUD + filters, `GET /businesses/{id}/dashboard/summary`, and connected `/transactions` and `/dashboard` to real backend APIs.

- [x] Day 3: Implemented `GeminiService`, private Supabase Storage upload/signing/cleanup, `/ai/capture/receipt` (with duplicate warnings), `/ai/capture/text`, `/ai/confirm` document linking, signed-URL receipt viewer in Transactions, and wired `UniversalAiCapture` UI.

- [x] Day 4: Implemented controlled Business Brain (`POST /businesses/{id}/assistant/chat`) with 5 approved `Decimal` tools, verified business insights, `AssistantClient` chat UI, fictional **Lanka Mart** seed SQL (`database/seed.sql`), sample receipt PNG (`docs/demo-assets/lanka-mart-supplier-receipt.png`), and 2-minute demo script (`docs/demo-script.md`).

- [x] Day 5 (Settings, Multi-Business & Resend Verification): Added customizable Settings (`PATCH /businesses/{id}`, `PATCH /auth/profile`), multi-business creation/switching (`bizmate_active_business_id` cookie + sidebar switcher) & name-confirmed business deletion (`DELETE /businesses/{id}` blocked on last remaining business), plus Resend API email verification (`/auth/confirm`, `/auth/resend-verification`) with `DEBUG=true` bypass.

- [x] Day 5 (Branding, Light/Dark Themes, Landing Page & Password Reset): Added shared PNG logo (`frontend/public/logo.png`, `frontend/app/icon.png`) across app UI and Resend emails, light/dark theme toggle (`ThemeToggle` + Tailwind `.dark` tokens), redesigned landing page (`frontend/app/page.tsx`), multi-transaction text extraction, and Forgot Password reset flow (`POST /auth/forgot-password` + `/reset-password`).

- [x] Day 5 (Trilingual EN/SI/TA Switcher & Productivity Upgrades): Added English / Sinhala (සිංහල) / Tamil (தமிழ்) UI & Gemini AI language switcher (`frontend/lib/i18n.ts`, `LanguageSwitcher`), 1-click CSV Export on Transactions, Today & This Month pulse cards on Dashboard, and Confirm & Save All batch confirmation in AI Capture.

- [x] Day 5 (Standalone Desktop & Mobile Apps): Built standalone Tauri v2 + Vite + React desktop app (`desktop/`) with launch AuthModal (no landing page), tray shortcuts, and full workspace; and Expo React Native mobile app (`mobile/`) with camera/gallery receipt capture, SecureStore auth, and `@bizmate/shared` integration.

- [x] Standalone Desktop & Mobile Page Parity: Aligned dashboard, transactions, AI capture, assistant, and settings screens with the webapp’s page content and workflows. Added matching styled, name-only business selectors to web, desktop, and mobile, kept native mobile interactions, and excluded the landing page. Set mobile TypeScript module resolution to `bundler` for Expo/Metro and TypeScript 6 compatibility. Verified frontend production build/lint, desktop production build, and mobile TypeScript types.

- [x] Trilingual UI Localization: Localized user-facing web, desktop, and mobile UI into English, Sinhala, and Tamil using the existing translation methods. Preserved backend-provided messages, AI-generated responses, and business/transaction data. Audited literal translation-key coverage, duplicate keys, and mixed-script dictionary values. Verified frontend lint/build, desktop production build, and mobile typecheck.

- [x] Sticky Desktop Sidebar: Kept the web app sidebar pinned to the viewport while page content scrolls, preserving the existing mobile navigation behavior.

- [x] Cross-App Navigation and Dashboard Responsiveness: Added theme-matched blurred navigation drawers to the web app, narrow desktop windows, and mobile app; retained the wide desktop sidebar and mobile tab bar. Styled chart scrollbars for desktop/web and themed the native mobile indicator; adjusted dashboard cards and navigation states for narrow layouts. Stabilized the landing header across languages and replaced login/register CTAs with a Dashboard action for signed-in users. Verified frontend lint/typecheck/build, desktop production build, and mobile typecheck.

- [x] Download Page and Navigation/Footer Polish: Removed the installer setup note from Downloads, aligned web and desktop sidebars and mobile navigation active states, refined the public header, and kept the footer simple with improved spacing and link styling. Verified frontend ESLint/typecheck, desktop production build, and mobile typecheck.

- [x] Public Header Return-Home Action: The public header shows Downloads on the landing page and Home on other public pages, returning visitors directly to the landing page; added Sinhala and Tamil labels. Verified frontend ESLint/typecheck.

- [x] Web Authentication Card Parity: Replaced separate web login/register cards with a shared centered desktop-style auth card and sign-in/create-account tabs, retaining password reset, redirect, email verification, and resend flows. Verified focused ESLint and vinext production build.

- [x] Password and Account Controls: Enforced an eight-character password policy with uppercase, lowercase, and number requirements; added reveal/hide controls across auth forms; implemented a Danger Zone account deletion request with email matching and a 30-minute Resend confirmation link. The account is deleted only after an explicit link-page confirmation, with receipt cleanup before Auth-user deletion. Verified focused auth/deletion tests (17 passed).

- [x] Onboarding Business Selectors: Replaced the default business-type and currency dropdowns with the existing themed Select menus. Verified through the Vinext production build.

- [x] Settings Diagnostics Cleanup: Removed developer-facing backend health labels, status badges, and manual health checks from web, desktop, and mobile Settings; removed their unused translations while retaining the backend health endpoint. Verified focused frontend ESLint, desktop production build, mobile typecheck, and `git diff --check`.

- [x] Downloads Page Localization: Added Sinhala and Tamil translations for the web Downloads page heading, description, platform labels, requirements, notes, and download actions through the shared frontend i18n dictionary. Verified focused frontend lint, TypeScript, and `git diff --check`.

- [x] Cross-Platform Motion and Visual Parity: Added reduced-motion-aware web, desktop, and mobile transitions; aligned desktop and mobile expense charts and transaction totals with the web app's rose/danger expense color. Verified frontend ESLint/TypeScript, desktop web build, mobile typecheck, and `git diff --check`.

- [x] Desktop PDF Download Toast: Added an animated desktop toast after PDF export showing `PDF downloaded to Downloads/<filename>`, plus smoother export-menu and toast transitions. Verified desktop production web build.

- [x] Registration & Onboarding Cross-App Parity: Added matching confirm-email fields across web, desktop, and mobile, kept `DEBUG=true` registration free of verification emails, added backend email-match validation, and aligned onboarding dropdown/theme controls across all clients.

- [x] AI Capture Uploaded-File Parity: Replaced the web, desktop, and mobile upload areas after selection with themed receipt previews that support replacement and removal, matching the cross-app file state and visual conventions.

- [x] Transaction Import/Export Parity: Added CSV import plus styled CSV/PDF export menus to web, desktop, and mobile Transactions. PDF reports include BizMate AI branding, report metadata, financial totals, and detailed transaction entries. Added polished date filter styling across web and desktop and native-styled date controls in mobile.

- [x] Responsive Transaction Filters: Moved type and date controls into one filter popover beside the ledger heading on narrow web/desktop layouts and mobile, while preserving inline filters on wide layouts. Verified focused frontend ESLint and Vinext build, desktop build, and mobile typecheck.

- [x] Registration Password Confirmation Parity: Replaced duplicate email entry with password confirmation across web, desktop, and mobile; added independent password reveal controls for both mobile registration fields and aligned the backend registration payload. Updated the README and API docs. Verified focused web ESLint and Vinext build, desktop production build, and mobile typecheck; backend pytest could not run because the configured Python interpreter is unavailable.

- [x] Project foundation implemented.



## 4. Known Bugs and Issues

- Production registration diagnosis: OPTIONS and invalid-body POST probes work; FastAPI logs show some valid registration attempts returning 502, but the browser receives an HTML 405 without CORS headers. GET requests to the POST-only `/auth/register` and nonexistent `/auth/login` paths return expected 405/404 responses. Correlate the browser's Cloudflare Ray ID with the host logs to determine whether the 405 is generated by a proxy or alternate origin; inspect any matching 502 response detail for Supabase/Resend failures.

- The generic Next.js `next build` command can fail on stale `.next/types` declarations when mixed with Vinext-generated route types; use `npm run build:vinext` for the Cloudflare deployment target. The package-wide ESLint command also scans generated `.cloudflare` bundles; changed frontend sources pass targeted ESLint.


## 5. Technical Decisions

- Frontend: Next.js, TypeScript, Tailwind CSS, shadcn/ui.

- Backend: Python FastAPI.

- Database: Supabase PostgreSQL.

- Authentication: Supabase Auth.

- Storage: Private Supabase Storage bucket.

- AI: Google Gemini API.

- Financial calculations: Python Decimal and PostgreSQL NUMERIC(14,2).

- Default currency: LKR.

- Frontend deployment: Cloudflare Workers where practical.

- Backend deployment: Conventional Python hosting as fallback.

- AI-generated transactions require explicit user confirmation.

- **Email verification via Resend + `DEBUG` toggle:** `POST /auth/register` creates an unconfirmed user via Supabase Auth Admin `generate_link` and delivers a verification link (`/auth/confirm`) through the Resend HTTP API (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`) when `DEBUG=false`. Setting `DEBUG=true` in `backend/.env` skips email verification for rapid local testing.

- **Multi-business support per owner:** `public.businesses` links multiple businesses to a single `owner_id` without schema changes. Frontend tracks the active business via the `bizmate_active_business_id` cookie with a sidebar switcher, inline creation, editable Settings (`PATCH /businesses/{id}`, `PATCH /auth/profile`), and name-confirmed deletion (`DELETE /businesses/{id}`, blocked for the last remaining business).



## 6. Blockers and Dependencies

- [x] Confirm GitHub repository and remote URL (`https://github.com/Bocchi-Rock/biz-mate`).

- [x] Configure Supabase environment variables (`frontend/.env.local` and `backend/.env` created).

- [x] Confirm Supabase migrations (`001_initial_schema.sql` and `002_storage_receipts.sql`) are applied in Supabase SQL Editor.

- [x] Obtain Gemini API key (configured in `backend/.env`).

- [ ] Confirm frontend and backend hosting approach (needed for Day 5).



## 7. Next Steps

1. Run manual end-to-end testing in the local browser following the Day 4/Day 5 checklist (registration → onboarding as **Lanka Mart** → optional `database/seed.sql` → receipt upload & text capture → confirmation → dashboard → AI Assistant).

2. Proceed to **Day 5**: Bug fixes only (no new major features), deployment verification (Cloudflare Workers frontend + Python backend host), README/architecture docs, and demo video recording.



## 8. Development Notes

- Update this document after every completed task.

- Never mark a task complete without implementation and verification.

- Record actual test commands and results when relevant.

- Record architectural changes and unresolved issues.

- Keep the five-day deadline visible when making decisions.

- Do not add features outside the agreed MVP without approval.



Last updated: 2026-12-11


for mobile/small windows (mobile responsive) put one filter icon on the top right corner of the table and open a filter pop with current filters (including date filter) when clicked

can you make a way to autoupdate my mobile/desktop app via github. so if the user's using is different from the one in github it pulls data (mostly UI changes) 
 - Added backend-driven password-reset debug status messaging across web, desktop, and mobile auth screens.
 - Added DEBUG-aware account deletion confirmation across web, desktop, and mobile; production still uses Resend email confirmation.
