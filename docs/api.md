# BizMate AI — API Contract

Base URL (local development): `http://localhost:8000`
Interactive OpenAPI docs: `http://localhost:8000/docs`

## Consistent Error Contract

All HTTP, validation, authentication, and authorization errors return:

```json
{
  "status_code": 401,
  "code": "unauthorized",
  "detail": "Missing Bearer authentication token.",
  "errors": null
}
```

## Public Endpoints

### `GET /health`
Verifies backend service availability and environment readiness.

### `POST /auth/register`
Creates a confirmed Supabase Auth user and `profiles` row (temporary MVP flow without an SMTP mail server).

## Protected Endpoints (Require `Authorization: Bearer <supabase_access_token>`)

### Businesses
- `GET /businesses` — Lists all businesses owned by the authenticated user.
- `POST /businesses` — Creates a business (`owner_id` derived strictly from JWT).
- `GET /businesses/{business_id}` — Retrieves a single business after ownership check.

### Transactions & Dashboard
- `GET /businesses/{business_id}/transactions` — Lists transactions (`transaction_type`, `category`, `start_date`, `end_date`, `limit`, `offset`).
- `POST /businesses/{business_id}/transactions` — Creates a confirmed sale or expense.
- `PATCH /transactions/{transaction_id}` — Partially updates a transaction after parent business ownership check.
- `DELETE /transactions/{transaction_id}` — Deletes a transaction after parent business ownership check.
- `GET /businesses/{business_id}/dashboard/summary` — Real `Decimal` summary (`total_sales`, `total_expenses`, `operating_result`, `transaction_count`, `recent_transactions`, `daily_series`, `monthly_series`, `expense_breakdown`).

### Universal AI Capture & Documents (Day 3)
- `POST /businesses/{business_id}/ai/capture/receipt` — Multipart upload (`PNG`, `JPG`, `WebP`, `PDF` up to 5 MB). Stores privately in `receipts` bucket, inserts unlinked `documents` row, extracts structured proposal via Gemini, checks for possible duplicates, and **never** writes to `transactions`.
- `POST /businesses/{business_id}/ai/capture/text` — Accepts `{"text": "..."}` and returns a structured `TransactionProposalResponse` with explicit `missing_fields` / `clarification_question` if ambiguous.
- `POST /businesses/{business_id}/ai/confirm` — Explicit user confirmation endpoint. Validates proposal, persists confirmed transaction in `transactions`, and links `document_id` if provided.
- `GET /businesses/{business_id}/documents` — Lists document metadata for the business.
- `GET /businesses/{business_id}/documents/{document_id}/url` — Returns a 5-minute signed URL for viewing a private receipt.
- `DELETE /businesses/{business_id}/documents/{document_id}` — Discards an unlinked receipt when cancelling a proposal.

### AI Assistant / Business Brain (Day 4)
- `POST /businesses/{business_id}/assistant/chat` — Accepts `{"question": "...", "history": [...]}`. Gemini selects from 5 approved calculation tools (`get_total_sales`, `get_total_expenses`, `get_operating_result`, `get_recent_transactions`, `get_expense_breakdown`), backend executes them with `Decimal` on verified database records, generates factual insights, and returns a grounded answer plus `tools_used`, `insights`, and `insufficient_data`.
