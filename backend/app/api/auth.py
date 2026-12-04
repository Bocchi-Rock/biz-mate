"""Authentication endpoints for MVP registration without an SMTP mail server."""

from fastapi import APIRouter, Depends, status

from app.core.supabase import SupabaseClient, get_supabase_client
from app.schemas.auth import RegisterRequest, RegisterResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a user without requiring email verification (MVP)",
)
async def register_user(
    payload: RegisterRequest,
    supabase: SupabaseClient = Depends(get_supabase_client),
) -> RegisterResponse:
    """Create a confirmed Supabase Auth user and profile row so testing needs no mail server."""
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
    )
