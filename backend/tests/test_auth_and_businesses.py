"""Tests for Supabase JWT verification, error handling, and business ownership authorization."""

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import uuid4

from fastapi.testclient import TestClient
import jwt

from app.core.config import Settings, get_settings
from app.core.supabase import get_supabase_client
from app.main import create_app

TEST_JWT_SECRET = "test-super-secret-jwt-key-at-least-32-chars"
USER_A_ID = "11111111-1111-1111-1111-111111111111"
USER_B_ID = "22222222-2222-2222-2222-222222222222"


class FakeSupabaseClient:
    """In-memory stub simulating Supabase PostgREST operations for unit tests."""

    def __init__(self, initial_businesses: list[dict[str, Any]] | None = None) -> None:
        self.profiles: dict[str, dict[str, Any]] = {}
        self.businesses: list[dict[str, Any]] = list(initial_businesses or [])

    async def select(
        self,
        table: str,
        *,
        params: dict[str, str] | None = None,
    ) -> list[dict[str, Any]]:
        if table != "businesses":
            return []

        rows = list(self.businesses)
        if params:
            if "owner_id" in params and params["owner_id"].startswith("eq."):
                owner_id = params["owner_id"][3:]
                rows = [r for r in rows if r["owner_id"] == owner_id]
            if "id" in params and params["id"].startswith("eq."):
                biz_id = params["id"][3:]
                rows = [r for r in rows if r["id"] == biz_id]
        return rows

    async def insert(
        self,
        table: str,
        payload: dict[str, Any],
        *,
        upsert: bool = False,
        on_conflict: str | None = None,
    ) -> dict[str, Any]:
        if table == "profiles":
            self.profiles[payload["id"]] = dict(payload)
            return dict(payload)

        if table == "businesses":
            record = {
                "id": str(uuid4()),
                "owner_id": payload["owner_id"],
                "business_name": payload["business_name"],
                "business_type": payload["business_type"],
                "currency": payload["currency"],
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            self.businesses.append(record)
            return record

        return dict(payload)


def _make_token(
    user_id: str,
    *,
    email: str = "owner@lankamart.lk",
    exp_delta_minutes: int = 30,
) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": "authenticated",
        "aud": "authenticated",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=exp_delta_minutes),
    }
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


def _build_test_client(
    initial_businesses: list[dict[str, Any]] | None = None,
) -> tuple[TestClient, FakeSupabaseClient]:
    app = create_app()
    fake_db = FakeSupabaseClient(initial_businesses=initial_businesses)
    test_settings = Settings(
        app_env="test",
        supabase_url="https://example.supabase.co",
        supabase_anon_key="anon-key",
        supabase_service_role_key="service-role-key",
        supabase_jwt_secret=TEST_JWT_SECRET,
    )

    app.dependency_overrides[get_settings] = lambda: test_settings
    app.dependency_overrides[get_supabase_client] = lambda: fake_db
    return TestClient(app), fake_db


def test_businesses_requires_authentication() -> None:
    """Missing Bearer token returns 401 with consistent ErrorResponse shape."""
    client, _ = _build_test_client()
    response = client.get("/businesses")

    assert response.status_code == 401
    body = response.json()
    assert body["code"] == "unauthorized"
    assert body["status_code"] == 401


def test_expired_jwt_is_rejected() -> None:
    """Expired Supabase JWT returns 401."""
    client, _ = _build_test_client()
    expired = _make_token(USER_A_ID, exp_delta_minutes=-5)
    response = client.get(
        "/businesses",
        headers={"Authorization": f"Bearer {expired}"},
    )

    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"


def test_create_and_list_businesses_scoped_to_authenticated_user() -> None:
    """POST /businesses derives owner_id from JWT and GET /businesses filters by owner."""
    other_biz = {
        "id": str(uuid4()),
        "owner_id": USER_B_ID,
        "business_name": "Other Shop",
        "business_type": "Retail",
        "currency": "LKR",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    client, _ = _build_test_client(initial_businesses=[other_biz])
    token_a = _make_token(USER_A_ID)

    create_resp = client.post(
        "/businesses",
        headers={"Authorization": f"Bearer {token_a}"},
        json={
            "business_name": "Lanka Mart",
            "business_type": "Retail / Grocery Shop",
            "currency": "lkr",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["owner_id"] == USER_A_ID
    assert created["business_name"] == "Lanka Mart"
    assert created["currency"] == "LKR"

    list_resp = client.get(
        "/businesses",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert list_resp.status_code == 200
    businesses = list_resp.json()
    assert len(businesses) == 1
    assert businesses[0]["id"] == created["id"]


def test_cross_business_access_is_forbidden() -> None:
    """User A cannot read User B's business by ID (returns 403 Forbidden)."""
    user_b_biz_id = str(uuid4())
    user_b_biz = {
        "id": user_b_biz_id,
        "owner_id": USER_B_ID,
        "business_name": "Competitor Store",
        "business_type": "Retail",
        "currency": "LKR",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    client, _ = _build_test_client(initial_businesses=[user_b_biz])
    token_a = _make_token(USER_A_ID)

    response = client.get(
        f"/businesses/{user_b_biz_id}",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "forbidden"


def test_missing_business_returns_not_found() -> None:
    """Requesting a nonexistent business UUID returns 404 Not Found."""
    client, _ = _build_test_client()
    token_a = _make_token(USER_A_ID)

    response = client.get(
        f"/businesses/{uuid4()}",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


def test_invalid_business_payload_returns_structured_validation_error() -> None:
    """Blank business_name returns 422 with ErrorResponse contract."""
    client, _ = _build_test_client()
    token_a = _make_token(USER_A_ID)

    response = client.post(
        "/businesses",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"business_name": "   ", "business_type": "Retail"},
    )
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "validation_error"
    assert body["status_code"] == 422
    assert isinstance(body["errors"], list)
