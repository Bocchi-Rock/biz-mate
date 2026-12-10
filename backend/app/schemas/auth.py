"""Pydantic schemas for user registration, email verification, and owner profile."""

from pydantic import BaseModel, Field, field_validator, model_validator

PASSWORD_REQUIREMENT = (
    "Use at least 8 characters, including an uppercase letter, "
    "a lowercase letter, and a number."
)


def _validate_clean_email(value: str) -> str:
    cleaned = value.strip().lower()
    if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
        raise ValueError("Enter a valid email address.")
    return cleaned


def _validate_password(value: str) -> str:
    if (
        len(value) < 8
        or not any(char.isupper() for char in value)
        or not any(char.islower() for char in value)
        or not any(char.isdigit() for char in value)
    ):
        raise ValueError(PASSWORD_REQUIREMENT)
    return value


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
    password: str = Field(..., min_length=8, max_length=128)
    redirect_url: str | None = Field(default=None, max_length=300)

    @field_validator("full_name")
    @classmethod
    def clean_full_name(cls, value: str) -> str:
        return _validate_clean_full_name(value)

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        return _validate_clean_email(value)

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        return _validate_password(value)

    @field_validator("redirect_url")
    @classmethod
    def clean_redirect_url(cls, value: str | None) -> str | None:
        return _validate_optional_redirect_url(value)

    @model_validator(mode="after")
    @classmethod
    def check_email_not_provided(cls, obj):
        if obj.email is None:
            raise ValueError("Email is required.")
        return obj


class PasswordUpdateRequest(BaseModel):
    """Validated new password for an authenticated account."""

    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        return _validate_password(value)


class PasswordUpdateResponse(BaseModel):
    updated: bool


class AccountDeletionRequest(BaseModel):
    """Email address confirmation required before sending a deletion link."""

    confirm_email: str = Field(..., min_length=3, max_length=254)

    @field_validator("confirm_email")
    @classmethod
    def clean_confirm_email(cls, value: str) -> str:
        return _validate_clean_email(value)


class AccountDeletionConfirmationResponse(BaseModel):
    sent: bool
    expires_in_minutes: int


class AccountDeletionStatusResponse(BaseModel):
    """Public flag used to select the local account-deletion confirmation flow."""

    debug: bool


class AccountDeletionConfirmRequest(BaseModel):
    """Signed email-link token required to permanently delete an account."""

    token: str = Field(..., min_length=1, max_length=4096)


class AccountDeletionConfirmResponse(BaseModel):
    deleted: bool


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


class PasswordResetStatusResponse(BaseModel):
    """Public password-reset readiness hint for client UI."""

    debug: bool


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
