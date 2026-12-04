"""Pydantic schemas for business creation and responses."""

from datetime import datetime
from pydantic import BaseModel, Field, field_validator


class BusinessCreate(BaseModel):
    """Validated payload for creating a business owned by the authenticated user."""

    business_name: str = Field(..., min_length=1, max_length=120)
    business_type: str = Field(..., min_length=1, max_length=80)
    currency: str = Field(default="LKR", min_length=3, max_length=3)

    @field_validator("business_name", "business_type")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        """Trim whitespace and reject blank strings."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, value: str) -> str:
        """Normalize ISO currency code to 3 uppercase letters."""
        cleaned = value.strip().upper()
        if len(cleaned) != 3 or not cleaned.isalpha():
            raise ValueError("Currency must be a 3-letter ISO code (e.g., LKR).")
        return cleaned


class BusinessResponse(BaseModel):
    """Serialized business record returned from the API."""

    id: str
    owner_id: str
    business_name: str
    business_type: str
    currency: str
    created_at: datetime
