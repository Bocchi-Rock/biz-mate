"""Authentication and owner profile endpoints (with Resend verification and DEBUG bypass)."""

from datetime import datetime, timedelta, timezone
from urllib.parse import quote, urlparse
from fastapi import APIRouter, Depends, status
import jwt

from app.core.config import Settings, get_settings
from app.core.exceptions import AppError, NotFoundError, UpstreamServiceError
from app.core.security import get_current_user
from app.core.supabase import SupabaseClient, get_supabase_client
from app.schemas.auth import (
    AccountDeletionConfirmRequest,
    AccountDeletionConfirmResponse,
    AccountDeletionConfirmationResponse,
    AccountDeletionStatusResponse,
    AccountDeletionRequest,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    PasswordResetStatusResponse,
    PasswordUpdateRequest,
    PasswordUpdateResponse,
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
ACCOUNT_DELETION_LINK_TTL_MINUTES = 30
ACCOUNT_DELETION_LINK_AUDIENCE = "bizmate-account-deletion"


@router.get("/account/deletion-status", response_model=AccountDeletionStatusResponse)
def account_deletion_status(
    settings: Settings = Depends(get_settings),
) -> AccountDeletionStatusResponse:
    """Expose only whether local direct account deletion is enabled."""
    return AccountDeletionStatusResponse(debug=settings.debug)


async def _delete_account_data(
    user_id: str,
    settings: Settings,
    supabase: SupabaseClient,
) -> None:
    """Remove an account and its private receipt objects after confirmation."""
    businesses = await supabase.select(
        "businesses",
        params={"owner_id": f"eq.{user_id}", "select": "id"},
    )
    for business in businesses:
        business_id = str(business.get("id", ""))
        if not business_id:
            continue
        documents = await supabase.select(
            "documents",
            params={"business_id": f"eq.{business_id}", "select": "file_path"},
        )
        for document in documents:
            file_path = str(document.get("file_path", "")).strip()
            if file_path:
                await supabase.delete_storage_object(
                    bucket=settings.supabase_receipts_bucket,
                    object_path=file_path,
                )
    await supabase.delete_auth_user(user_id=user_id)


@router.get("/password-reset-status", response_model=PasswordResetStatusResponse)
def password_reset_status(
    settings: Settings = Depends(get_settings),
) -> PasswordResetStatusResponse:
    """Expose only the backend debug state needed for password-reset UI messaging."""
    return PasswordResetStatusResponse(debug=settings.debug)


def _resolve_callback_base(settings: Settings, redirect_url: str | None) -> str:
    """Validate optional native/web redirect_url against allowed schemes and origins."""
    default_url = f"{settings.public_app_url}/auth/confirm"
    if not redirect_url:
        return default_url

    parsed = urlparse(redirect_url)
    if parsed.scheme in ("bizmate", "exp"):
        return redirect_url.split("?", 1)[0]

    origin = f"{parsed.scheme}://{parsed.netloc}".lower()
    allowed_origins = {o.rstrip("/").lower() for o in settings.cors_origins}
    allowed_origins.add(settings.public_app_url.lower())
    if origin in allowed_origins or parsed.hostname in ("localhost", "127.0.0.1", "tauri.localhost"):
        return redirect_url.split("?", 1)[0]

    raise AppError(
        "Untrusted redirect_url origin.",
        status_code=status.HTTP_400_BAD_REQUEST,
        code="invalid_redirect_url",
    )


def _build_auth_callback_url(
    settings: Settings,
    *,
    redirect_url: str | None,
    token_hash: str,
    link_type: str,
    next_path: str | None = None,
) -> str:
    base = _resolve_callback_base(settings, redirect_url)
    url = f"{base}?token_hash={quote(token_hash, safe='')}&type={quote(link_type, safe='')}"
    if next_path:
        url = f"{url}&next={quote(next_path, safe='')}"
    return url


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

    verify_url = _build_auth_callback_url(
        settings,
        redirect_url=payload.redirect_url,
        token_hash=hashed_token,
        link_type="signup",
    )
    logo_url = f"{settings.public_app_url}/logo.png"
    try:
        await email_service.send_verification_email(
            to_email=payload.email,
            full_name=payload.full_name,
            verify_url=verify_url,
            logo_url=logo_url,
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

    verify_url = _build_auth_callback_url(
        settings,
        redirect_url=payload.redirect_url,
        token_hash=hashed_token,
        link_type="magiclink",
    )
    await email_service.send_verification_email(
        to_email=payload.email,
        full_name=full_name,
        verify_url=verify_url,
        logo_url=f"{settings.public_app_url}/logo.png",
    )

    return ResendVerificationResponse(
        sent=True,
        message="Verification email sent. Check your inbox.",
    )


@router.post(
    "/forgot-password",
    response_model=ForgotPasswordResponse,
    summary="Send password reset link via Resend API",
)
async def forgot_password(
    payload: ForgotPasswordRequest,
    settings: Settings = Depends(get_settings),
    supabase: SupabaseClient = Depends(get_supabase_client),
    email_service: ResendEmailService = Depends(get_email_service),
) -> ForgotPasswordResponse:
    """Generate a Supabase recovery token and send a password reset email via Resend."""
    if not email_service.is_configured:
        raise UpstreamServiceError(
            "RESEND_API_KEY is not configured. Add RESEND_API_KEY to backend/.env to send password reset emails."
        )

    generic_msg = (
        "If an account exists for that email address, a password reset link has been sent."
    )
    user = await supabase.find_user_by_email(email=payload.email)
    if not user:
        return ForgotPasswordResponse(sent=True, message=generic_msg)

    metadata = user.get("user_metadata") if isinstance(user.get("user_metadata"), dict) else {}
    full_name = str(metadata.get("full_name") or "")

    generated = await supabase.generate_auth_link(
        link_type="recovery",
        email=payload.email,
    )
    _, hashed_token = _extract_user_id_and_hashed_token(generated)
    if not hashed_token:
        raise UpstreamServiceError("Supabase did not return a recovery token.")

    reset_url = _build_auth_callback_url(
        settings,
        redirect_url=payload.redirect_url,
        token_hash=hashed_token,
        link_type="recovery",
        next_path="/reset-password",
    )
    await email_service.send_password_reset_email(
        to_email=payload.email,
        full_name=full_name,
        reset_url=reset_url,
        logo_url=f"{settings.public_app_url}/logo.png",
    )

    return ForgotPasswordResponse(sent=True, message=generic_msg)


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


@router.patch(
    "/password",
    response_model=PasswordUpdateResponse,
    summary="Update the authenticated user's password",
)
async def update_my_password(
    payload: PasswordUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    supabase: SupabaseClient = Depends(get_supabase_client),
) -> PasswordUpdateResponse:
    """Apply the validated password to the authenticated Supabase Auth user."""
    await supabase.update_auth_user_password(
        user_id=current_user.id,
        password=payload.password,
    )
    return PasswordUpdateResponse(updated=True)


@router.post(
    "/account/delete-confirmation",
    response_model=AccountDeletionConfirmationResponse,
    summary="Email a time-limited account deletion confirmation link",
)
async def request_account_deletion_confirmation(
    payload: AccountDeletionRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    email_service: ResendEmailService = Depends(get_email_service),
    supabase: SupabaseClient = Depends(get_supabase_client),
) -> AccountDeletionConfirmationResponse:
    """Send an email link; account data is not deleted until that link is confirmed."""
    if payload.confirm_email != current_user.email.strip().lower():
        raise AppError(
            "Confirmation email does not match the authenticated account.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="confirmation_mismatch",
        )

    if settings.debug:
        if not settings.supabase_service_role_key:
            raise UpstreamServiceError(
                "SUPABASE_SERVICE_ROLE_KEY is not configured for direct account deletion."
            )
        await _delete_account_data(current_user.id, settings, supabase)
        return AccountDeletionConfirmationResponse(sent=False, expires_in_minutes=0)

    if not email_service.is_configured:
        raise UpstreamServiceError(
            "RESEND_API_KEY is not configured. Configure Resend to confirm account deletion."
        )
    if not settings.supabase_service_role_key:
        raise UpstreamServiceError(
            "SUPABASE_SERVICE_ROLE_KEY is not configured for signed deletion links."
        )

    token = jwt.encode(
        {
            "sub": current_user.id,
            "email": current_user.email.strip().lower(),
            "purpose": "account_deletion",
            "aud": ACCOUNT_DELETION_LINK_AUDIENCE,
            "exp": datetime.now(timezone.utc)
            + timedelta(minutes=ACCOUNT_DELETION_LINK_TTL_MINUTES),
        },
        settings.supabase_service_role_key,
        algorithm="HS256",
    )
    confirmation_url = (
        f"{settings.public_app_url}/account-deletion/confirm"
        f"#token={quote(token, safe='')}"
    )
    await email_service.send_account_deletion_email(
        to_email=current_user.email,
        confirmation_url=confirmation_url,
        expires_in_minutes=ACCOUNT_DELETION_LINK_TTL_MINUTES,
        logo_url=f"{settings.public_app_url}/logo.png",
    )

    return AccountDeletionConfirmationResponse(
        sent=True,
        expires_in_minutes=ACCOUNT_DELETION_LINK_TTL_MINUTES,
    )


@router.post(
    "/account/confirm-deletion",
    response_model=AccountDeletionConfirmResponse,
    summary="Confirm account deletion using the emailed link token",
)
async def confirm_account_deletion(
    payload: AccountDeletionConfirmRequest,
    settings: Settings = Depends(get_settings),
    supabase: SupabaseClient = Depends(get_supabase_client),
) -> AccountDeletionConfirmResponse:
    """Delete the account and its receipts only after validating the email link."""
    if not settings.supabase_service_role_key:
        raise UpstreamServiceError(
            "SUPABASE_SERVICE_ROLE_KEY is not configured for signed deletion links."
        )
    try:
        claims = jwt.decode(
            payload.token,
            settings.supabase_service_role_key,
            algorithms=["HS256"],
            audience=ACCOUNT_DELETION_LINK_AUDIENCE,
        )
    except jwt.InvalidTokenError as exc:
        raise AppError(
            "This account deletion link is invalid or expired. Request a new one.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="invalid_deletion_link",
        ) from exc

    user_id = claims.get("sub")
    email = claims.get("email")
    if (
        claims.get("purpose") != "account_deletion"
        or not isinstance(user_id, str)
        or not user_id.strip()
        or not isinstance(email, str)
        or not email.strip()
    ):
        raise AppError(
            "This account deletion link is invalid or expired. Request a new one.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="invalid_deletion_link",
        )

    await _delete_account_data(user_id, settings, supabase)
    return AccountDeletionConfirmResponse(deleted=True)
