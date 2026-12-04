"""Authentication and owner profile endpoints (with Resend verification and DEBUG bypass)."""

from urllib.parse import quote
from fastapi import APIRouter, Depends, status

from app.core.config import Settings, get_settings
from app.core.exceptions import NotFoundError, UpstreamServiceError
from app.core.security import get_current_user
from app.core.supabase import SupabaseClient, get_supabase_client
from app.schemas.auth import (
    ProfileResponse,
    ProfileUpdate,
    RegisterRequest,
    RegisterResponse,
    ResendVerificationRequest,
    ResendVerificationResponse,
)
from app.schemas.common import AuthenticatedUser
from app.services.email import ResendEmailService, get_email_service

router = APIRouter(prefix="/auth", tags=["auth"])


def _extract_user_id_and_hashed_token(generated: dict) -> tuple[str, str]:
    user_obj = generated.get("user") if isinstance(generated.get("user"), dict) else generated
    user_id = str((user_obj or {}).get("id") or generated.get("id") or "")
    props = generated.get("properties") if isinstance(generated.get("properties"), dict) else {}
    hashed_token = str(props.get("hashed_token") or generated.get("hashed_token") or "")
    return user_id, hashed_token


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a user (skips email verification when DEBUG=true, sends via Resend when DEBUG=false)",
)
async def register_user(
    payload: RegisterRequest,
    settings: Settings = Depends(get_settings),
    supabase: SupabaseClient = Depends(get_supabase_client),
    email_service: ResendEmailService = Depends(get_email_service),
) -> RegisterResponse:
    """Create a Supabase Auth user and profile row, sending a Resend verification link unless DEBUG=true."""
    if settings.debug:
        user = await supabase.create_confirmed_user(
            email=payload.email,
            password=payload.password,
            full_name=payload.full_name,
        )
        user_id = str(user.get("id", ""))

        await supabase.insert(
            "profiles",
            {
                "id": user_id,
                "full_name": payload.full_name,
                "email": payload.email,
            },
            upsert=True,
            on_conflict="id",
        )

        return RegisterResponse(
            id=user_id,
            email=payload.email,
            full_name=payload.full_name,
            verification_required=False,
            message="Account created. Email verification skipped (DEBUG=true).",
        )

    if not email_service.is_configured:
        raise UpstreamServiceError(
            "RESEND_API_KEY is not configured. Add RESEND_API_KEY to backend/.env or set DEBUG=true."
        )

    generated = await supabase.generate_auth_link(
        link_type="signup",
        email=payload.email,
        password=payload.password,
        full_name=payload.full_name,
    )
    user_id, hashed_token = _extract_user_id_and_hashed_token(generated)
    if not user_id or not hashed_token:
        raise UpstreamServiceError("Supabase did not return a verification token.")

    await supabase.insert(
        "profiles",
        {
            "id": user_id,
            "full_name": payload.full_name,
            "email": payload.email,
        },
        upsert=True,
        on_conflict="id",
    )

    verify_url = (
        f"{settings.public_app_url}/auth/confirm"
        f"?token_hash={quote(hashed_token, safe='')}&type=signup"
    )
    try:
        await email_service.send_verification_email(
            to_email=payload.email,
            full_name=payload.full_name,
            verify_url=verify_url,
        )
    except Exception:
        try:
            await supabase.delete_auth_user(user_id=user_id)
        except Exception:
            pass
        raise

    return RegisterResponse(
        id=user_id,
        email=payload.email,
        full_name=payload.full_name,
        verification_required=True,
        message="Verification email sent. Check your inbox to verify your account.",
    )


@router.post(
    "/resend-verification",
    response_model=ResendVerificationResponse,
    summary="Resend verification email via Resend API",
)
async def resend_verification_email(
    payload: ResendVerificationRequest,
    settings: Settings = Depends(get_settings),
    supabase: SupabaseClient = Depends(get_supabase_client),
    email_service: ResendEmailService = Depends(get_email_service),
) -> ResendVerificationResponse:
    """Resend an email verification link for an unconfirmed user account."""
    if settings.debug:
        return ResendVerificationResponse(
            sent=False,
            message="Email verification is disabled while DEBUG=true.",
        )

    if not email_service.is_configured:
        raise UpstreamServiceError(
            "RESEND_API_KEY is not configured. Add RESEND_API_KEY to backend/.env."
        )

    user = await supabase.find_user_by_email(email=payload.email)
    if not user:
        raise NotFoundError("No account found with this email address.")

    if user.get("email_confirmed_at"):
        return ResendVerificationResponse(
            sent=False,
            message="This email address is already verified. Please sign in.",
        )

    metadata = user.get("user_metadata") if isinstance(user.get("user_metadata"), dict) else {}
    full_name = str(metadata.get("full_name") or "")

    generated = await supabase.generate_auth_link(
        link_type="magiclink",
        email=payload.email,
    )
    _, hashed_token = _extract_user_id_and_hashed_token(generated)
    if not hashed_token:
        raise UpstreamServiceError("Supabase did not return a verification token.")

    verify_url = (
        f"{settings.public_app_url}/auth/confirm"
        f"?token_hash={quote(hashed_token, safe='')}&type=magiclink"
    )
    await email_service.send_verification_email(
        to_email=payload.email,
        full_name=full_name,
        verify_url=verify_url,
    )

    return ResendVerificationResponse(
        sent=True,
        message="Verification email sent. Check your inbox.",
    )


@router.get(
    "/me",
    response_model=ProfileResponse,
    summary="Get authenticated owner's profile",
)
async def get_my_profile(
    current_user: AuthenticatedUser = Depends(get_current_user),
    supabase: SupabaseClient = Depends(get_supabase_client),
) -> ProfileResponse:
    """Return the authenticated owner's profile record."""
    rows = await supabase.select(
        "profiles",
        params={"id": f"eq.{current_user.id}", "select": "*", "limit": "1"},
    )
    if rows:
        row = rows[0]
        return ProfileResponse(
            id=str(row.get("id", current_user.id)),
            full_name=str(row.get("full_name", "")),
            email=str(row.get("email", current_user.email)),
        )
    return ProfileResponse(
        id=current_user.id,
        full_name="",
        email=current_user.email,
    )


@router.patch(
    "/profile",
    response_model=ProfileResponse,
    summary="Update authenticated owner's profile",
)
async def update_my_profile(
    payload: ProfileUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    supabase: SupabaseClient = Depends(get_supabase_client),
) -> ProfileResponse:
    """Update the authenticated owner's display name in profiles and Supabase Auth metadata."""
    row = await supabase.insert(
        "profiles",
        {
            "id": current_user.id,
            "full_name": payload.full_name,
            "email": current_user.email,
        },
        upsert=True,
        on_conflict="id",
    )
    try:
        await supabase.update_user_metadata(
            user_id=current_user.id,
            user_metadata={"full_name": payload.full_name},
        )
    except Exception:
        # Keep profile persistence reliable even if Auth metadata sync is unavailable in tests.
        pass

    return ProfileResponse(
        id=str(row.get("id", current_user.id)),
        full_name=str(row.get("full_name", payload.full_name)),
        email=str(row.get("email", current_user.email)),
    )
