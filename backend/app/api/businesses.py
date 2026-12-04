"""Protected business management API endpoints."""

from fastapi import APIRouter, Depends, status

from app.core.security import get_current_user, require_business_owner
from app.core.supabase import SupabaseClient, get_supabase_client
from app.schemas.business import BusinessCreate, BusinessResponse
from app.schemas.common import AuthenticatedUser

router = APIRouter(prefix="/businesses", tags=["businesses"])


@router.get(
    "",
    response_model=list[BusinessResponse],
    summary="List authenticated user's businesses",
)
async def list_businesses(
    current_user: AuthenticatedUser = Depends(get_current_user),
    supabase: SupabaseClient = Depends(get_supabase_client),
) -> list[BusinessResponse]:
    """Return all businesses owned by the authenticated user."""
    rows = await supabase.select(
        "businesses",
        params={
            "owner_id": f"eq.{current_user.id}",
            "select": "*",
            "order": "created_at.asc",
        },
    )
    return [BusinessResponse.model_validate(row) for row in rows]


@router.post(
    "",
    response_model=BusinessResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new business",
)
async def create_business(
    payload: BusinessCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    supabase: SupabaseClient = Depends(get_supabase_client),
) -> BusinessResponse:
    """Create a business owned by the authenticated user."""
    await supabase.insert(
        "profiles",
        {
            "id": current_user.id,
            "email": current_user.email,
            "full_name": "",
        },
        upsert=True,
        on_conflict="id",
    )

    row = await supabase.insert(
        "businesses",
        {
            "owner_id": current_user.id,
            "business_name": payload.business_name,
            "business_type": payload.business_type,
            "currency": payload.currency,
        },
    )
    return BusinessResponse.model_validate(row)


@router.get(
    "/{business_id}",
    response_model=BusinessResponse,
    summary="Retrieve business details",
)
async def get_business(
    business: BusinessResponse = Depends(require_business_owner),
) -> BusinessResponse:
    """Return a single business after verifying ownership."""
    return business
