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

### `GET /businesses`
Lists all businesses owned by the authenticated user.

### `POST /businesses`
Creates a business owned by the authenticated user (`owner_id` is derived strictly from the verified JWT).

### `GET /businesses/{business_id}`
Retrieves a single business after verifying ownership (`403` if owned by another user, `404` if missing).

### `GET /businesses/{business_id}/transactions`
Lists transactions for a verified business. Optional query parameters: `transaction_type` (`sale` | `expense`), `category`, `start_date`, `end_date`, `limit`, `offset`.

### `POST /businesses/{business_id}/transactions`
Creates a confirmed sale or expense (`amount` validated as positive `Decimal` with up to 2 decimal places).

### `PATCH /transactions/{transaction_id}`
Partially updates an existing transaction after verifying ownership of its parent business.

### `DELETE /transactions/{transaction_id}`
Deletes an existing transaction after verifying ownership of its parent business.

### `GET /businesses/{business_id}/dashboard/summary`
Computes real financial dashboard metrics (`total_sales`, `total_expenses`, `operating_result`, `transaction_count`, `recent_transactions`, `daily_series`, `monthly_series`, `expense_breakdown`) using `Decimal` arithmetic only.
