"""Tests for Supabase JWT verification, error handling, and business ownership authorization."""

from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import parse_qs, urlparse
from uuid import uuid4

from fastapi.testclient import TestClient
import jwt

from app.core.config import Settings, get_settings
from app.core.exceptions import UpstreamServiceError
from app.core.supabase import get_supabase_client
from app.main import create_app
from app.services.email import get_email_service

TEST_JWT_SECRET = "test-super-secret-jwt-key-at-least-32-chars"
TEST_SERVICE_ROLE_KEY = "test-service-role-key-at-least-32-chars"
USER_A_ID = "11111111-1111-1111-1111-111111111111"
USER_B_ID = "22222222-2222-2222-2222-222222222222"


class FakeEmailService:
    """In-memory stub simulating Resend email delivery."""

    def __init__(self, configured: bool = True) -> None:
        self.configured = configured
        self.sent_emails: list[dict[str, str]] = []

    @property
    def is_configured(self) -> bool:
        return self.configured

    async def send_verification_email(
        self,
        *,
        to_email: str,
        full_name: str,
        verify_url: str,
        logo_url: str = "",
    ) -> None:
        self.sent_emails.append(
            {
                "kind": "verification",
                "to_email": to_email,
                "full_name": full_name,
                "verify_url": verify_url,
                "logo_url": logo_url,
            }
        )

    async def send_password_reset_email(
        self,
        *,
        to_email: str,
        full_name: str,
        reset_url: str,
        logo_url: str = "",
    ) -> None:
        self.sent_emails.append(
            {
                "kind": "reset",
                "to_email": to_email,
                "full_name": full_name,
                "reset_url": reset_url,
                "logo_url": logo_url,
            }
        )

    async def send_account_deletion_email(
        self,
        *,
        to_email: str,
        confirmation_url: str,
        expires_in_minutes: int,
        logo_url: str = "",
    ) -> None:
        self.sent_emails.append(
            {
                "kind": "account_deletion",
                "to_email": to_email,
                "confirmation_url": confirmation_url,
                "expires_in_minutes": str(expires_in_minutes),
                "logo_url": logo_url,
            }
        )


class FakeSupabaseClient:
    """In-memory stub simulating Supabase PostgREST & Auth Admin operations."""

    def __init__(
        self,
        initial_businesses: list[dict[str, Any]] | None = None,
        initial_documents: list[dict[str, Any]] | None = None,
    ) -> None:
        self.profiles: dict[str, dict[str, Any]] = {}
        self.businesses: list[dict[str, Any]] = list(initial_businesses or [])
        self.documents: list[dict[str, Any]] = list(initial_documents or [])
        self.auth_users: dict[str, dict[str, Any]] = {}
        self.deleted_storage_paths: list[str] = []
        self.updated_passwords: dict[str, str] = {}
        self.fail_storage_deletion = False

    async def select(
        self,
        table: str,
        *,
        params: dict[str, str] | None = None,
    ) -> list[dict[str, Any]]:
        if table == "profiles":
            rows = list(self.profiles.values())
            if params and "id" in params and params["id"].startswith("eq."):
                uid = params["id"][3:]
                rows = [r for r in rows if r["id"] == uid]
            return rows

        if table == "documents":
            rows = list(self.documents)
            if params and "business_id" in params and params["business_id"].startswith("eq."):
                biz_id = params["business_id"][3:]
                rows = [r for r in rows if r["business_id"] == biz_id]
            return rows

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

    async def update(
        self,
        table: str,
        *,
        params: dict[str, str],
        payload: dict[str, Any],
    ) -> list[dict[str, Any]]:
        if table != "businesses":
            return []
        target_id = params.get("id", "")
        if target_id.startswith("eq."):
            target_id = target_id[3:]
        updated: list[dict[str, Any]] = []
        for row in self.businesses:
            if row["id"] == target_id:
                row.update(payload)
                updated.append(dict(row))
        return updated

    async def delete(
        self,
        table: str,
        *,
        params: dict[str, str],
    ) -> list[dict[str, Any]]:
        if table != "businesses":
            return []
        target_id = params.get("id", "")
        if target_id.startswith("eq."):
            target_id = target_id[3:]
        deleted = [r for r in self.businesses if r["id"] == target_id]
        self.businesses = [r for r in self.businesses if r["id"] != target_id]
        return deleted

    async def delete_storage_object(self, *, bucket: str, object_path: str) -> None:
        if self.fail_storage_deletion:
            raise UpstreamServiceError("Receipt cleanup failed.")
        self.deleted_storage_paths.append(f"{bucket}/{object_path}")

    async def create_confirmed_user(
        self, *, email: str, password: str, full_name: str
    ) -> dict[str, Any]:
        uid = str(uuid4())
        user = {
            "id": uid,
            "email": email,
            "email_confirmed_at": datetime.now(timezone.utc).isoformat(),
            "user_metadata": {"full_name": full_name},
        }
        self.auth_users[email] = user
        return user

    async def generate_auth_link(
        self,
        *,
        link_type: str,
        email: str,
        password: str | None = None,
        full_name: str | None = None,
        redirect_to: str | None = None,
    ) -> dict[str, Any]:
        existing = self.auth_users.get(email)
        uid = existing["id"] if existing else str(uuid4())
        if not existing:
            self.auth_users[email] = {
                "id": uid,
                "email": email,
                "email_confirmed_at": None,
                "user_metadata": {"full_name": full_name or ""},
            }
        return {
            "id": uid,
            "email": email,
            "properties": {
                "hashed_token": f"hashed-{link_type}-token",
            },
        }

    async def find_user_by_email(self, *, email: str) -> dict[str, Any] | None:
        return self.auth_users.get(email)

    async def update_user_metadata(
        self, *, user_id: str, user_metadata: dict[str, Any]
    ) -> dict[str, Any]:
        for user in self.auth_users.values():
            if user["id"] == user_id:
                user["user_metadata"] = user_metadata
                return user
        return {"id": user_id, "user_metadata": user_metadata}

    async def delete_auth_user(self, *, user_id: str) -> None:
        self.auth_users = {
            k: v for k, v in self.auth_users.items() if v["id"] != user_id
        }
        self.profiles.pop(user_id, None)
        deleted_business_ids = {
            row["id"] for row in self.businesses if row["owner_id"] == user_id
        }
        self.businesses = [
            row for row in self.businesses if row["owner_id"] != user_id
        ]
        self.documents = [
            row for row in self.documents if row["business_id"] not in deleted_business_ids
        ]

    async def update_auth_user_password(self, *, user_id: str, password: str) -> None:
        self.updated_passwords[user_id] = password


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
    initial_documents: list[dict[str, Any]] | None = None,
    *,
    debug: bool = False,
    email_configured: bool = True,
) -> tuple[TestClient, FakeSupabaseClient, FakeEmailService]:
    app = create_app()
    fake_db = FakeSupabaseClient(
        initial_businesses=initial_businesses,
        initial_documents=initial_documents,
    )
    fake_email = FakeEmailService(configured=email_configured)
    test_settings = Settings(
        app_env="test",
        debug=debug,
        frontend_origin="http://localhost:3000",
        supabase_url="https://example.supabase.co",
        supabase_anon_key="anon-key",
        supabase_service_role_key=TEST_SERVICE_ROLE_KEY,
        supabase_jwt_secret=TEST_JWT_SECRET,
        resend_api_key="re_test_key" if email_configured else "",
    )

    app.dependency_overrides[get_settings] = lambda: test_settings
    app.dependency_overrides[get_supabase_client] = lambda: fake_db
    app.dependency_overrides[get_email_service] = lambda: fake_email
    return TestClient(app), fake_db, fake_email


def test_businesses_requires_authentication() -> None:
    """Missing Bearer token returns 401 with consistent ErrorResponse shape."""
    client, _, _ = _build_test_client()
    response = client.get("/businesses")

    assert response.status_code == 401
    body = response.json()
    assert body["code"] == "unauthorized"
    assert body["status_code"] == 401


def test_password_reset_status_reflects_backend_debug_flag() -> None:
    """Clients can show the reset warning only when backend DEBUG is enabled."""
    client, _, _ = _build_test_client(debug=True, email_configured=True)
    debug_response = client.get("/auth/password-reset-status")

    assert debug_response.status_code == 200
    assert debug_response.json() == {"debug": True}

    client, _, _ = _build_test_client(debug=False, email_configured=True)
    production_response = client.get("/auth/password-reset-status")

    assert production_response.status_code == 200
    assert production_response.json() == {"debug": False}


def test_expired_jwt_is_rejected() -> None:
    """Expired Supabase JWT returns 401."""
    client, _, _ = _build_test_client()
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
    client, _, _ = _build_test_client(initial_businesses=[other_biz])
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
    client, _, _ = _build_test_client(initial_businesses=[user_b_biz])
    token_a = _make_token(USER_A_ID)

    response = client.get(
        f"/businesses/{user_b_biz_id}",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "forbidden"


def test_missing_business_returns_not_found() -> None:
    """Requesting a nonexistent business UUID returns 404 Not Found."""
    client, _, _ = _build_test_client()
    token_a = _make_token(USER_A_ID)

    response = client.get(
        f"/businesses/{uuid4()}",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


def test_invalid_business_payload_returns_structured_validation_error() -> None:
    """Blank business_name returns 422 with ErrorResponse contract."""
    client, _, _ = _build_test_client()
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


def test_update_business_settings_and_owner_isolation() -> None:
    """Owner can customize business name, type, and currency; non-owners get 403."""
    biz_id = str(uuid4())
    user_a_biz = {
        "id": biz_id,
        "owner_id": USER_A_ID,
        "business_name": "Old Mart",
        "business_type": "Retail",
        "currency": "LKR",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    client, _, _ = _build_test_client(initial_businesses=[user_a_biz])
    token_a = _make_token(USER_A_ID)
    token_b = _make_token(USER_B_ID)

    forbidden = client.patch(
        f"/businesses/{biz_id}",
        headers={"Authorization": f"Bearer {token_b}"},
        json={"business_name": "Hijacked"},
    )
    assert forbidden.status_code == 403

    updated = client.patch(
        f"/businesses/{biz_id}",
        headers={"Authorization": f"Bearer {token_a}"},
        json={
            "business_name": "Lanka Super Mart",
            "business_type": "Wholesale & Distribution",
            "currency": "usd",
        },
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["business_name"] == "Lanka Super Mart"
    assert body["business_type"] == "Wholesale & Distribution"
    assert body["currency"] == "USD"


def test_multi_business_creation_preserves_profile_and_delete_enforces_at_least_one() -> None:
    """One owner can create multiple businesses and delete secondary ones, but never the last one."""
    client, fake_db, _ = _build_test_client()
    token_a = _make_token(USER_A_ID)

    client.patch(
        "/auth/profile",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"full_name": "Kasun Perera"},
    )

    biz1 = client.post(
        "/businesses",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"business_name": "Lanka Mart", "business_type": "Retail", "currency": "LKR"},
    ).json()
    biz2 = client.post(
        "/businesses",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"business_name": "Lanka Cafe", "business_type": "Food & Beverage / Cafe", "currency": "LKR"},
    ).json()

    # Creating additional businesses must not overwrite owner's saved full_name.
    assert fake_db.profiles[USER_A_ID]["full_name"] == "Kasun Perera"

    fake_db.documents.append(
        {
            "id": str(uuid4()),
            "business_id": biz2["id"],
            "file_path": f"{biz2['id']}/receipt.png",
        }
    )

    delete_second = client.delete(
        f"/businesses/{biz2['id']}",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert delete_second.status_code == 200
    assert delete_second.json() == {"deleted": True, "id": biz2["id"]}
    assert fake_db.deleted_storage_paths == [f"receipts/{biz2['id']}/receipt.png"]

    # Deleting the only remaining business is blocked.
    delete_last = client.delete(
        f"/businesses/{biz1['id']}",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert delete_last.status_code == 400
    assert delete_last.json()["code"] == "cannot_delete_last_business"


def test_register_debug_true_skips_resend_verification() -> None:
    """When DEBUG=true, registration confirms user immediately without calling Resend."""
    client, fake_db, fake_email = _build_test_client(debug=True, email_configured=False)

    res = client.post(
        "/auth/register",
        json={
            "full_name": "Kasun Perera",
            "email": "kasun@lankamart.lk",
            "password": "Password123!",
        },
    )
    assert res.status_code == 201
    body = res.json()
    assert body["verification_required"] is False
    assert fake_email.sent_emails == []
    assert fake_db.auth_users["kasun@lankamart.lk"]["email_confirmed_at"] is not None


def test_register_debug_false_sends_resend_verification_and_supports_resend() -> None:
    """When DEBUG=false, registration sends a Resend verification email pointing to /auth/confirm."""
    client, _, fake_email = _build_test_client(debug=False, email_configured=True)

    res = client.post(
        "/auth/register",
        json={
            "full_name": "Nimali Silva",
            "email": "nimali@lankamart.lk",
            "password": "Password123!",
        },
    )
    assert res.status_code == 201
    body = res.json()
    assert body["verification_required"] is True
    assert len(fake_email.sent_emails) == 1
    assert fake_email.sent_emails[0]["to_email"] == "nimali@lankamart.lk"
    assert "/auth/confirm?token_hash=hashed-signup-token&type=signup" in fake_email.sent_emails[0]["verify_url"]

    resend = client.post(
        "/auth/resend-verification",
        json={"email": "nimali@lankamart.lk"},
    )
    assert resend.status_code == 200
    assert resend.json()["sent"] is True
    assert len(fake_email.sent_emails) == 2
    assert "type=magiclink" in fake_email.sent_emails[1]["verify_url"]


def test_register_rejects_password_without_required_character_classes() -> None:
    client, fake_db, _ = _build_test_client(debug=True)

    response = client.post(
        "/auth/register",
        json={
            "full_name": "Test Owner",
            "email": "test@lankamart.lk",
            "password": "password123",
        },
    )

    assert response.status_code == 422
    assert "uppercase letter" in response.json()["errors"][0]["msg"]
    assert fake_db.auth_users == {}


def test_authenticated_password_update_enforces_policy() -> None:
    client, fake_db, _ = _build_test_client()
    token = _make_token(USER_A_ID)

    invalid = client.patch(
        "/auth/password",
        headers={"Authorization": f"Bearer {token}"},
        json={"password": "password123"},
    )
    assert invalid.status_code == 422

    valid = client.patch(
        "/auth/password",
        headers={"Authorization": f"Bearer {token}"},
        json={"password": "Password123!"},
    )
    assert valid.status_code == 200
    assert valid.json() == {"updated": True}
    assert fake_db.updated_passwords[USER_A_ID] == "Password123!"


def test_account_deletion_requires_email_link_and_cleans_receipts() -> None:
    business_id = str(uuid4())
    business = {
        "id": business_id,
        "owner_id": USER_A_ID,
        "business_name": "Test Shop",
        "business_type": "Retail",
        "currency": "LKR",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    document = {
        "id": str(uuid4()),
        "business_id": business_id,
        "file_path": f"{business_id}/receipt.png",
    }
    client, fake_db, fake_email = _build_test_client(
        initial_businesses=[business],
        initial_documents=[document],
    )
    fake_db.profiles[USER_A_ID] = {
        "id": USER_A_ID,
        "full_name": "Owner",
        "email": "owner@lankamart.lk",
    }
    fake_db.auth_users["owner@lankamart.lk"] = {"id": USER_A_ID}
    token = _make_token(USER_A_ID)
    headers = {"Authorization": f"Bearer {token}"}

    mismatch = client.post(
        "/auth/account/delete-confirmation",
        headers=headers,
        json={"confirm_email": "other@lankamart.lk"},
    )
    assert mismatch.status_code == 400
    assert fake_db.auth_users["owner@lankamart.lk"]["id"] == USER_A_ID
    assert fake_db.deleted_storage_paths == []

    requested = client.post(
        "/auth/account/delete-confirmation",
        headers=headers,
        json={"confirm_email": "OWNER@LANKAMART.LK"},
    )
    assert requested.status_code == 200
    assert requested.json() == {"sent": True, "expires_in_minutes": 30}
    assert fake_db.auth_users["owner@lankamart.lk"]["id"] == USER_A_ID
    assert fake_db.deleted_storage_paths == []
    assert fake_email.sent_emails[0]["kind"] == "account_deletion"
    assert fake_email.sent_emails[0]["to_email"] == "owner@lankamart.lk"

    confirmation_url = fake_email.sent_emails[0]["confirmation_url"]
    token = parse_qs(urlparse(confirmation_url).fragment)["token"][0]

    invalid_link = client.post(
        "/auth/account/confirm-deletion",
        json={"token": "invalid-token"},
    )
    assert invalid_link.status_code == 400
    assert fake_db.auth_users["owner@lankamart.lk"]["id"] == USER_A_ID

    expired_token = jwt.encode(
        {
            "sub": USER_A_ID,
            "email": "owner@lankamart.lk",
            "purpose": "account_deletion",
            "aud": "bizmate-account-deletion",
            "exp": datetime.now(timezone.utc) - timedelta(minutes=1),
        },
        TEST_SERVICE_ROLE_KEY,
        algorithm="HS256",
    )
    expired_link = client.post(
        "/auth/account/confirm-deletion",
        json={"token": expired_token},
    )
    assert expired_link.status_code == 400
    assert fake_db.auth_users["owner@lankamart.lk"]["id"] == USER_A_ID

    fake_db.fail_storage_deletion = True
    cleanup_failure = client.post(
        "/auth/account/confirm-deletion",
        json={"token": token},
    )
    assert cleanup_failure.status_code == 502
    assert fake_db.auth_users["owner@lankamart.lk"]["id"] == USER_A_ID
    assert fake_db.deleted_storage_paths == []

    fake_db.fail_storage_deletion = False
    deleted = client.post(
        "/auth/account/confirm-deletion",
        json={"token": token},
    )
    assert deleted.status_code == 200
    assert deleted.json() == {"deleted": True}
    assert fake_db.auth_users == {}
    assert fake_db.profiles == {}
    assert fake_db.businesses == []
    assert fake_db.documents == []
    assert fake_db.deleted_storage_paths == [f"receipts/{document['file_path']}"]


def test_debug_account_deletion_confirms_by_matching_email_without_sending() -> None:
    """DEBUG mode deletes directly after the authenticated email is re-entered."""
    business_id = str(uuid4())
    business = {
        "id": business_id,
        "owner_id": USER_A_ID,
        "business_name": "Debug Shop",
        "business_type": "Retail",
        "currency": "LKR",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    client, fake_db, fake_email = _build_test_client(
        initial_businesses=[business],
        debug=True,
        email_configured=False,
    )
    fake_db.profiles[USER_A_ID] = {
        "id": USER_A_ID,
        "full_name": "Owner",
        "email": "owner@lankamart.lk",
    }
    fake_db.auth_users["owner@lankamart.lk"] = {"id": USER_A_ID}
    token = _make_token(USER_A_ID)
    headers = {"Authorization": f"Bearer {token}"}

    status_response = client.get("/auth/account/deletion-status")
    assert status_response.json() == {"debug": True}

    deleted = client.post(
        "/auth/account/delete-confirmation",
        headers=headers,
        json={"confirm_email": "OWNER@LANKAMART.LK"},
    )
    assert deleted.status_code == 200
    assert deleted.json() == {"sent": False, "expires_in_minutes": 0}
    assert fake_email.sent_emails == []
    assert fake_db.auth_users == {}


def test_profile_get_and_patch() -> None:
    """Authenticated owner can read and update their full_name via /auth/me and /auth/profile."""
    client, _, _ = _build_test_client()
    token_a = _make_token(USER_A_ID, email="owner@lankamart.lk")

    patch_res = client.patch(
        "/auth/profile",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"full_name": "Amal Fernando"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["full_name"] == "Amal Fernando"

    me_res = client.get(
        "/auth/me",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert me_res.status_code == 200
    assert me_res.json() == {
        "id": USER_A_ID,
        "full_name": "Amal Fernando",
        "email": "owner@lankamart.lk",
    }


def test_forgot_password_sends_reset_email_and_hides_missing_accounts() -> None:
    """POST /auth/forgot-password sends branded reset link via Resend for existing accounts."""
    client, fake_db, fake_email = _build_test_client(debug=False, email_configured=True)
    fake_db.auth_users["kasun@lankamart.lk"] = {
        "id": USER_A_ID,
        "email": "kasun@lankamart.lk",
        "email_confirmed_at": datetime.now(timezone.utc).isoformat(),
        "user_metadata": {"full_name": "Kasun Perera"},
    }

    missing_res = client.post(
        "/auth/forgot-password",
        json={"email": "unknown@lankamart.lk"},
    )
    assert missing_res.status_code == 200
    assert missing_res.json()["sent"] is True
    assert fake_email.sent_emails == []

    existing_res = client.post(
        "/auth/forgot-password",
        json={"email": "kasun@lankamart.lk"},
    )
    assert existing_res.status_code == 200
    assert existing_res.json()["sent"] is True
    assert len(fake_email.sent_emails) == 1
    sent = fake_email.sent_emails[0]
    assert sent["kind"] == "reset"
    assert sent["logo_url"] == "http://localhost:3000/logo.png"
    assert "type=recovery" in sent["reset_url"]
    assert "next=%2Freset-password" in sent["reset_url"]


def test_native_deep_link_redirect_url_and_untrusted_origin_rejection() -> None:
    """Native deep links (bizmate://) are allowed while arbitrary external origins are rejected."""
    client, _, fake_email = _build_test_client(debug=False, email_configured=True)

    native_res = client.post(
        "/auth/register",
        json={
            "full_name": "Mobile Owner",
            "email": "mobile@lankamart.lk",
            "password": "Password123!",
            "redirect_url": "bizmate://auth/confirm",
        },
    )
    assert native_res.status_code == 201
    assert fake_email.sent_emails[0]["verify_url"].startswith(
        "bizmate://auth/confirm?token_hash=hashed-signup-token&type=signup"
    )

    evil_res = client.post(
        "/auth/register",
        json={
            "full_name": "Attacker",
            "email": "attacker@lankamart.lk",
            "password": "Password123!",
            "redirect_url": "https://evil.example/phish",
        },
    )
    assert evil_res.status_code == 400
    assert evil_res.json()["code"] == "invalid_redirect_url"


def test_cors_allows_tauri_desktop_origin() -> None:
    """GET /health allows Tauri desktop app origins (prod + Vite dev) via CORS."""
    client, _, _ = _build_test_client()
    for origin in ("http://tauri.localhost", "http://localhost:1420"):
        res = client.get("/health", headers={"Origin": origin})
        assert res.status_code == 200
        assert res.headers.get("access-control-allow-origin") == origin


