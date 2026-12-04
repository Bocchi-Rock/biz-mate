# BizMate AI — API Contract

Base URL (local development): `http://localhost:8000`

## Health Check (Day 1)

### `GET /health`

Verifies backend service availability and environment readiness.

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "BizMate AI API",
  "environment": "development",
  "timestamp": "2026-12-04T11:45:00Z",
  "supabase_configured": false
}
```

## Planned Endpoints (Day 2+)

- `GET /businesses`
- `POST /businesses`
- `GET /businesses/{id}`
- `GET /businesses/{id}/transactions`
- `POST /businesses/{id}/transactions`
- `PATCH /transactions/{id}`
- `DELETE /transactions/{id}`
- `GET /businesses/{id}/dashboard/summary`
