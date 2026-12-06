"""Pydantic schemas for user registration, email verification, and owner profile."""

from pydantic import BaseModel, Field, field_validator


def _validate_clean_email(value: str) -> str:
    cleaned = value.strip().lower()
    if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
        raise ValueError("Enter a valid email address.")
    return cleaned


def _validate_clean_full_name(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Full name cannot be blank.")
    return cleaned


def _validate_optional_redirect_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not (
        cleaned.startswith("bizmate://")
        or cleaned.startswith("exp://")
        or cleaned.startswith("http://")
        or cleaned.startswith("https://")
    ):
        raise ValueError("Unsupported redirect URL scheme.")
    return cleaned


class RegisterRequest(BaseModel):
    """Validated user registration payload."""

    full_name: str = Field(..., min_length=1, max_length=120)
    email: str = Field(..., min_length=3, max_length=254)
    password: str = Field(..., min_length=6, max_length=128)
    redirect_url: str | None = Field(default=None, max_length=300)

    @field_validator("full_name")
    @classmethod
    def clean_full_name(cls, value: str) -> str:
        return _validate_clean_full_name(value)

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        return _validate_clean_email(value)

    @field_validator("redirect_url")
    @classmethod
    def clean_redirect_url(cls, value: str | None) -> str | None:
        return _validate_optional_redirect_url(value)


class RegisterResponse(BaseModel):
    """Created user summary returned after registration."""

    id: str
    email: str
    full_name: str
    verification_required: bool = False
    message: str = ""


class ResendVerificationRequest(BaseModel):
    """Payload to resend an account verification email."""

    email: str = Field(..., min_length=3, max_length=254)
    redirect_url: str | None = Field(default=None, max_length=300)

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        return _validate_clean_email(value)

    @field_validator("redirect_url")
    @classmethod
    def clean_redirect_url(cls, value: str | None) -> str | None:
        return _validate_optional_redirect_url(value)


class ResendVerificationResponse(BaseModel):
    """Result after requesting a verification email resend."""

    sent: bool
    message: str


class ForgotPasswordRequest(BaseModel):
    """Payload to request a password reset email."""

    email: str = Field(..., min_length=3, max_length=254)
    redirect_url: str | None = Field(default=None, max_length=300)

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        return _validate_clean_email(value)

    @field_validator("redirect_url")
    @classmethod
    def clean_redirect_url(cls, value: str | None) -> str | None:
        return _validate_optional_redirect_url(value)


class ForgotPasswordResponse(BaseModel):
    """Safe generic response after requesting a password reset email."""

    sent: bool
    message: str


class ProfileResponse(BaseModel):
    """Owner profile returned by /auth/me and /auth/profile."""

    id: str
    full_name: str
    email: str


class ProfileUpdate(BaseModel):
    """Validated payload for updating owner profile fields."""

    full_name: str = Field(..., min_length=1, max_length=120)

    @field_validator("full_name")
    @classmethod
    def clean_full_name(cls, value: str) -> str:
        return _validate_clean_full_name(value)
