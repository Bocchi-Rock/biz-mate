# BizMate AI

BizMate AI is a business operations and financial record-keeping app for small businesses. It supports sales and expense tracking, receipt capture, dashboards, and an AI assistant grounded in verified backend calculations. The default currency is Sri Lankan Rupees (LKR).

### Key capabilities

- Web, desktop, and mobile interfaces with matching trilingual language and light/dark theme controls.
- Supabase email/password registration and sign-in with full name and password confirmation, plus optional email verification.
- Business onboarding with styled business-type and currency selectors.
- Sales and expense CRUD with date/type filters, CSV import, CSV export, and branded PDF reports.
- Receipt photo/PDF capture with replace/remove controls and a selected-file preview.
- Editable Gemini transaction proposals with explicit confirmation before records are saved.
- Database-backed dashboards and a controlled AI assistant that uses approved backend calculations.

## What is in this repository?

| Directory | Contents |
| --- | --- |
| `frontend/` | Next.js web app, built and deployed to Cloudflare Workers with Vinext |
| `backend/` | FastAPI API for authentication, records, receipt processing, and AI |
| `desktop/` | Tauri desktop app (Windows only) |
| `mobile/` | Expo / React Native mobile app |
| `packages/shared/` | Shared TypeScript API client, types, and validation |
| `database/migrations/` | Supabase schema, RLS policies, and private receipt storage setup |
| `database/seed.sql` | Optional fictional demo business data |
| `docs/` | Supabase setup, API contract, and demo instructions |

## Architecture

```mermaid
flowchart LR
    User[Business owner]
    Web[Web: Next.js + Vinext]
    Desktop[Desktop: Tauri + React]
    Mobile[Mobile: Expo + React Native]
    Shared[Shared TypeScript API client]
    Auth[Supabase Auth]
    API[FastAPI backend]
    DB[(Supabase PostgreSQL)]
    Storage[(Private Supabase Storage)]
    Gemini[Google Gemini]
    Resend[Resend email]

    User --> Web
    User --> Desktop
    User --> Mobile
    Web --> Auth
    Desktop --> Auth
    Mobile --> Auth
    Web --> Shared
    Desktop --> Shared
    Mobile --> Shared
    Shared -->|HTTPS + Supabase access token| API
    API -->|JWT-verified, owner-scoped operations| DB
    API --> Storage
    API -->|Structured AI requests| Gemini
    API -->|Verification and confirmation emails| Resend
```

### Application boundaries

- **Web** uses Next.js with Vinext for the Cloudflare Workers deployment. Its Supabase client manages the user's auth session; application data APIs are served by FastAPI.
- **Desktop** is a Tauri v2 shell around a React/Vite UI. **Mobile** is an Expo / React Native app. Both use the same backend API contract as web.
- **Shared client** in [`packages/shared/`](packages/shared/) keeps API methods, request/response types, and password validation consistent across the three clients.
- **Transactions** support CSV import and CSV/PDF export across web, desktop, and mobile. CSV/PDF files are generated in the client while transaction records and authorization continue to come from the FastAPI backend.
- **Capture** screens replace the upload area with the selected receipt preview/file card, allowing users to replace or remove an uploaded receipt before extraction.
- **Backend** in [`backend/app/`](backend/app/) owns authorization, data validation, database operations, file handling, financial calculations, and all calls to Gemini and Resend.
- **Supabase** provides Auth, PostgreSQL, and a private receipt bucket. The frontend clients use only the public anon key; the service-role key stays on the backend.

### Main request flows

1. A user registers or signs in through Supabase Auth. Registration asks for a full name, email, password, and password confirmation; `DEBUG=true` skips registration verification emails, while production mode can send verification links through Resend.
2. The client sends its Supabase access token as a Bearer token with protected FastAPI requests.
3. FastAPI verifies the token, validates request data with Pydantic, and checks that the authenticated owner has access to the requested business before reading or changing its records.
4. For receipt capture, FastAPI validates the upload, stores it privately, and asks Gemini for structured extraction. The selected file remains visible in the web/desktop/mobile capture screen until it is replaced or removed. The returned transaction is only a proposal; the user reviews and explicitly confirms before the backend saves it.
5. Transaction CSV imports are parsed by each client and submitted through the normal transaction creation API. CSV and branded PDF exports are generated locally by web/desktop/mobile clients from the currently loaded ledger records.
6. Dashboard figures and assistant tools are calculated from saved transactions using Python `Decimal`. The AI assistant can select only approved backend calculation tools; it cannot issue SQL or write records.
7. Account deletion first requires matching the signed-in email, then a short-lived Resend confirmation link and explicit click. The backend removes receipt objects before deleting the Auth user and its cascading database records.

### Data model

| Entity | Purpose and relationship |
| --- | --- |
| `auth.users` | Supabase Auth identity for each account |
| `profiles` | One profile per Auth user; cascades when the Auth user is removed |
| `businesses` | Owned by a profile; one owner can have multiple businesses |
| `transactions` | Sale or expense for a business; amount is PostgreSQL `NUMERIC(14,2)` |
| `documents` | Receipt metadata for a business; optionally links to a transaction |
| `receipts` Storage bucket | Private receipt files; object paths are scoped under a business ID |

Database relationships, indexes, constraints, and RLS policies are defined in [`database/migrations/001_initial_schema.sql`](database/migrations/001_initial_schema.sql) and [`database/migrations/002_storage_receipts.sql`](database/migrations/002_storage_receipts.sql). The receipt file itself lives in Supabase Storage, so account deletion explicitly removes those objects; database cascades alone do not delete stored files.

### Backend modules

| Module | Responsibility |
| --- | --- |
| [`backend/app/api/`](backend/app/api/) | FastAPI route handlers and request/response contracts |
| [`backend/app/core/security.py`](backend/app/core/security.py) | Supabase JWT verification and business ownership checks |
| [`backend/app/core/supabase.py`](backend/app/core/supabase.py) | Server-side Supabase Auth Admin, PostgREST, and Storage operations |
| [`backend/app/services/finance.py`](backend/app/services/finance.py) | Approved financial calculations using `Decimal` |
| [`backend/app/services/gemini.py`](backend/app/services/gemini.py) | Gemini structured extraction and assistant integration |
| [`backend/app/services/assistant.py`](backend/app/services/assistant.py) | Allow-listed assistant tools and verified calculations |
| [`backend/app/services/email.py`](backend/app/services/email.py) | Resend email delivery |

## Requirements

- Git
- Node.js 20.9 or later and npm
- Python 3.11 or later
- A Supabase project for database, authentication, and private receipt storage
- Google Gemini API key for AI receipt/text capture and assistant features
- Resend API key for real email delivery (optional for local registration when `DEBUG=true`)
- Rust and the platform build tools required by Tauri if building the native desktop application
- Expo Go or Android Studio / Xcode for running a mobile build

## Quick start

### 1. Get the code and install JavaScript dependencies

```bash
git clone https://github.com/Bocchi-Rock/biz-mate.git
cd biz-mate

cd frontend
npm install
cd ../desktop
npm install
cd ../mobile
npm install
cd ..
```

In Windows PowerShell, if the `npm` command is blocked by script execution policy, use `npm.cmd` instead (for example, `npm.cmd install`).

### 2. Create and configure Supabase

Create a Supabase project, enable email/password sign-in, and run these SQL files in the Supabase SQL Editor, in order:

1. [`database/migrations/001_initial_schema.sql`](database/migrations/001_initial_schema.sql) — creates profiles, businesses, transactions, documents, and their ownership/RLS policies.
2. [`database/migrations/002_storage_receipts.sql`](database/migrations/002_storage_receipts.sql) — creates the private `receipts` bucket and storage policies.

The setup guide has more detail: [`docs/supabase-setup.md`](docs/supabase-setup.md).

For development, use a separate Supabase project from production. Do not run `database/seed.sql` against a live project; it is optional demo data for a development database.

### 3. Configure local environment files

Copy the example files, then replace placeholders with values from your own Supabase, Gemini, and Resend projects. These local files are ignored by Git.

```powershell
# Run from the repository root in Windows PowerShell
Copy-Item .env.example backend\.env
Copy-Item desktop\.env.example desktop\.env
Copy-Item mobile\.env.example mobile\.env
```

Also create `frontend/.env.local` with the frontend variables below. On macOS/Linux, use `cp` instead of `Copy-Item`.

#### `frontend/.env.local`

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

#### `backend/.env`

Set at least these values for local development:

```dotenv
APP_ENV=development
DEBUG=true
FRONTEND_ORIGIN=http://localhost:3000
APP_BASE_URL=http://localhost:3000

SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_ONLY_SERVICE_ROLE_KEY
SUPABASE_JWT_SECRET=YOUR_SUPABASE_JWT_SECRET
SUPABASE_RECEIPTS_BUCKET=receipts

GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-3.5-flash-lite

# Needed to send email when DEBUG=false
RESEND_API_KEY=YOUR_RESEND_API_KEY
RESEND_FROM_EMAIL=BizMate AI <onboarding@resend.dev>
```

Keep the Supabase service-role key and all provider API keys in the backend only. Never put them in a `NEXT_PUBLIC_*`, `VITE_*`, or `EXPO_PUBLIC_*` variable.

#### Desktop and mobile environment files

The desktop app reads `desktop/.env`:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_API_BASE_URL=http://localhost:8000
```

The mobile app reads `mobile/.env`:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
EXPO_PUBLIC_API_BASE_URL=http://localhost:8000
```

When using a physical phone, `localhost` refers to the phone itself. Set `EXPO_PUBLIC_API_BASE_URL` to your development computer's LAN address instead, for example `http://192.168.1.50:8000`, and ensure both devices are on the same network.

The combined placeholder list is in [`.env.example`](.env.example). Never commit real environment files.

### 4. Start the backend

Create a virtual environment and install Python dependencies:

```bash
cd backend
python -m venv .venv

# macOS/Linux
source .venv/bin/activate

# Windows PowerShell (use this instead of the line above)
.\.venv\Scripts\Activate.ps1

python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The API is at `http://localhost:8000`; interactive API documentation is at `http://localhost:8000/docs`. Leave this terminal running.

### 5. Start the app(s)

Start the web app in a second terminal:

```bash
cd frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Desktop app (native Tauri window):

```bash
cd desktop
npm run dev
```

To run the desktop UI in a regular browser during development, use `npm run dev:web` in `desktop/`.

Mobile app:

```bash
cd mobile
npm run start
```

Scan the Expo QR code with Expo Go, or use the Expo CLI to launch an Android/iOS simulator. Configure the API URL for the device as described above.

## Email and demo-account notes

**Resend accounts without a verified sending domain may only deliver to the account's verified recipient address(es).** To test locally without registration emails, set `DEBUG=true` in `backend/.env`; registration skips email verification in debug mode. Set `DEBUG=false` and configure a verified Resend sender/domain for real email verification.

Account deletion is deliberately stricter: it always requires a time-limited Resend confirmation link and an explicit click. `DEBUG=true` does **not** bypass this deletion confirmation. Configure Resend and the backend Supabase service-role key to test that flow.

New passwords must be at least 8 characters and contain an uppercase letter, a lowercase letter, and a number.

## Tests and checks

Run backend tests:

```bash
cd backend
python -m pytest
```

Check frontend lint and the Cloudflare/Vinext production build:

```bash
cd frontend
npm run lint
npm run build:vinext
```

If `npm run lint` reports errors under generated `.cloudflare/` files, lint the application source directly with `npx eslint app components lib`.

Typecheck/build the desktop app and typecheck mobile:

```bash
cd desktop
npm run build:web

cd ../mobile
npm run typecheck
```

The repository's Cloudflare deployment uses Vinext. `npm run build` runs the standard Next.js build and is not the deployment build used here.

## Deploy the web app to Cloudflare Workers

1. Authenticate the Cloudflare CLI using the account that owns the Worker.
2. Confirm the Worker name and configuration in [`frontend/cloudflare.config.ts`](frontend/cloudflare.config.ts).
3. Configure production environment variables/secrets in Cloudflare, including Supabase URL and anon key, API base URL, and any other values needed by the deployed frontend.
4. From `frontend/`, run:

   ```bash
   npm run build:vinext
   npm run deploy:vinext
   ```

5. Configure the backend's `APP_BASE_URL` and `FRONTEND_ORIGIN` for the deployed Workers origin, and allow that origin in Supabase Auth redirect URL settings. Update the frontend's `NEXT_PUBLIC_API_BASE_URL` to the deployed backend URL.

Deploy the FastAPI backend separately to a Python-compatible host. Set its environment variables in the hosting provider's secret/configuration settings, not in Git. For production, use `DEBUG=false`, HTTPS, a valid Resend sender, and the correct frontend origin. See [`docs/api.md`](docs/api.md) for API routes.

## Data safety and architecture notes

- Use Python `Decimal` and PostgreSQL `NUMERIC(14,2)` for money.
- Dashboard values come from saved database records. AI-generated transactions are proposals and are not saved until a user reviews and confirms them.
- Receipt files are stored in a private Supabase Storage bucket.
- Uploaded AI Capture files are shown as replaceable/removable previews after selection on web, desktop, and mobile.
- CSV imports are parsed and validated before normal authenticated transaction creation requests are sent. CSV and branded PDF exports are generated on the client and do not expose backend provider credentials.
- PDF reports include BizMate AI branding, report period, currency, sales, expenses, operating result, and transaction details.
- Authentication and business ownership are checked by the backend; database tables and storage also use RLS policies.
- Keep each frontend app and the backend as separate deployments/services.

## Troubleshooting

- **CORS / failed API requests:** Confirm the backend is running and `FRONTEND_ORIGIN` exactly matches the app origin (scheme, hostname, and port). Restart the backend after editing `.env`.
- **Missing Supabase configuration:** Verify the correct app-specific environment file exists and restart its dev server.
- **Invalid refresh token:** Clear the app's local session for the affected localhost origin, then sign in again.
- **Registration email not received:** With `DEBUG=true`, registration skips email delivery. Otherwise verify the Resend API key, sender/domain configuration, and recipient restrictions.
- **Receipt upload or AI capture fails:** Confirm the storage migration is applied, the private `receipts` bucket exists, and the backend has valid Supabase and Gemini credentials.
- **Mobile app cannot reach the API:** Use the computer's LAN IP instead of `localhost`; check the phone and computer share a network and that the backend port is reachable.

## Further reading

- [Supabase setup](docs/supabase-setup.md)
- [API documentation](docs/api.md)
- [Demo script](docs/demo-script.md)
- [Project progress and roadmap](PROGRESS.md)
- [Engineering and safety instructions](AGENTS.md)
