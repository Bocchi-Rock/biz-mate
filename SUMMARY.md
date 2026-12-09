# BizMate AI — Project Summary

## Overview

BizMate AI is a business operations and financial record-keeping application for Sri Lankan small businesses. It helps owners capture sales and expenses, review financial activity, upload receipts, and ask AI-assisted questions about their business.

The default currency is **Sri Lankan Rupees (LKR)**.

## Main Features

- Email/password authentication through Supabase Auth
- Business profile and onboarding management
- Sales and expense creation, editing, and deletion
- Financial dashboard based on saved database records
- Receipt image upload through private Supabase Storage
- Gemini-powered extraction of transactions from receipts or natural-language text
- Editable AI transaction proposals that require explicit confirmation before saving
- AI assistant responses grounded in approved backend calculations
- Account deletion with email verification and a confirmation link

## How It Works

1. A user signs in through Supabase Auth.
2. The web, desktop, or mobile client sends the Supabase access token to the FastAPI backend.
3. FastAPI verifies the token and checks business ownership for protected operations.
4. Validated sales and expenses are stored in Supabase PostgreSQL.
5. For receipt or text capture, Gemini extracts structured transaction details.
6. The user reviews and confirms the proposed transaction before it is saved.
7. Dashboard and assistant calculations use verified saved records and Python `Decimal` arithmetic.
8. Receipt files remain private and are linked to business and optional transaction records.

## Architecture

BizMate AI is organized into separate applications and shared components:

- **Web:** Next.js, TypeScript, Tailwind CSS, and shadcn/ui
- **Desktop:** Tauri v2 with React and Vite
- **Mobile:** Expo and React Native
- **Shared package:** Shared TypeScript API methods, types, and validation
- **Backend:** Python FastAPI and Pydantic
- **Database:** Supabase PostgreSQL
- **Authentication:** Supabase Auth
- **Storage:** Private Supabase Storage receipts bucket
- **AI:** Google Gemini called only from the backend
- **Email:** Resend for verification and account-deletion confirmation

```mermaid
flowchart LR
    User[Business Owner]
    Web[Web App]
    Desktop[Desktop App]
    Mobile[Mobile App]
    API[FastAPI Backend]
    Auth[Supabase Auth]
    DB[(PostgreSQL)]
    Storage[(Private Receipts)]
    Gemini[Google Gemini]

    User --> Web
    User --> Desktop
    User --> Mobile
    Web --> Auth
    Desktop --> Auth
    Mobile --> Auth
    Web --> API
    Desktop --> API
    Mobile --> API
    API --> DB
    API --> Storage
    API --> Gemini
```

## Data Model

The initial data model consists of:

- `profiles` — one profile for each authenticated user
- `businesses` — businesses owned by profiles
- `transactions` — sales or expenses linked to a business
- `documents` — receipt metadata linked to a business and optionally to a transaction
- Supabase Storage `receipts` bucket — private receipt files scoped by business

Database relationships, indexes, constraints, ownership checks, and row-level security policies are managed through SQL migrations.

## Financial and AI Rules

- Money is stored using PostgreSQL `NUMERIC(14,2)`.
- Backend financial calculations use Python `Decimal`, never floating-point arithmetic.
- Dashboard figures come only from saved database records.
- Operating result means recorded sales minus recorded operating expenses; it is not represented as statutory accounting profit.
- Gemini API keys remain on the backend.
- Gemini responses must be structured JSON and validated by Pydantic.
- Missing or uncertain values must not be invented.
- AI may propose transactions, but it may never save confirmed records directly.
- The assistant may use only approved backend calculation functions and cannot execute arbitrary SQL.

## Security and Data Safety

- Protected API requests require an authenticated Supabase access token.
- FastAPI verifies ownership before reading or changing business data.
- Supabase Row Level Security protects database records.
- Receipt objects use private storage and scoped object paths.
- Service-role credentials and provider API keys stay on the backend.
- Environment files and secrets are excluded from Git.
- Account deletion removes receipt objects before deleting the Auth user and cascading database records.

## Repository Layout

- `frontend/` — Next.js web application
- `desktop/` — Tauri desktop application
- `mobile/` — Expo mobile application
- `backend/` — FastAPI backend and tests
- `database/` — migrations and optional demo data
- `packages/shared/` — shared TypeScript API types and validation
- `docs/` — setup, API, and demo documentation

## Development Status

BizMate AI is designed as an MVP built for simplicity and demonstration reliability. The primary implementation priorities are authentication, business onboarding, transaction CRUD, a database-backed dashboard, receipt and text capture, explicit transaction confirmation, and verified AI-assisted financial answers.
