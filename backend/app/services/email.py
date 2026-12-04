"""Transactional email delivery using the Resend HTTP API."""

import html
from fastapi import Depends
import httpx

from app.core.config import Settings, get_settings
from app.core.exceptions import UpstreamServiceError

RESEND_EMAILS_URL = "https://api.resend.com/emails"


class ResendEmailService:
    """Lightweight async Resend API client for email verification."""

    def __init__(self, api_key: str, from_email: str) -> None:
        self.api_key = api_key.strip()
        self.from_email = from_email.strip() or "BizMate AI <onboarding@resend.dev>"

    @property
    def is_configured(self) -> bool:
        """Return True when RESEND_API_KEY is present."""
        return bool(self.api_key)

    async def send_verification_email(
        self,
        *,
        to_email: str,
        full_name: str,
        verify_url: str,
    ) -> None:
        """Send an account verification link via Resend."""
        if not self.is_configured:
            raise UpstreamServiceError(
                "RESEND_API_KEY is not configured. Set RESEND_API_KEY in backend/.env or enable DEBUG=true for local testing."
            )

        greeting_name = html.escape(full_name.strip() or "there")
        escaped_url = html.escape(verify_url, quote=True)

        subject = "Verify your BizMate AI email address"
        html_body = (
            "<div style=\"font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; "
            "max-width: 520px; margin: 0 auto; padding: 24px; color: #171717;\">"
            "<div style=\"margin-bottom: 16px;\">"
            "<span style=\"display: inline-block; background: #059669; color: #ffffff; "
            "font-weight: 700; padding: 6px 10px; border-radius: 6px;\">B</span>"
            "<span style=\"font-weight: 600; font-size: 16px; margin-left: 8px;\">BizMate AI</span>"
            "</div>"
            "<h1 style=\"font-size: 20px; margin: 0 0 12px;\">Confirm your email address</h1>"
            f"<p style=\"font-size: 14px; line-height: 1.6; color: #404040;\">Hi {greeting_name},</p>"
            "<p style=\"font-size: 14px; line-height: 1.6; color: #404040;\">"
            "Welcome to BizMate AI. Click the button below to verify your email address and finish setting up your business."
            "</p>"
            "<p style=\"margin: 24px 0;\">"
            f"<a href=\"{escaped_url}\" style=\"display: inline-block; background: #059669; color: #ffffff; "
            "text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 20px; border-radius: 8px;\">"
            "Verify Email Address</a></p>"
            "<p style=\"font-size: 12px; line-height: 1.5; color: #737373;\">"
            "If the button does not work, copy and paste this link into your browser:<br />"
            f"<a href=\"{escaped_url}\" style=\"color: #059669; word-break: break-all;\">{escaped_url}</a>"
            "</p></div>"
        )
        text_body = (
            f"Hi {full_name.strip() or 'there'},\n\n"
            "Welcome to BizMate AI. Verify your email address by opening the link below:\n\n"
            f"{verify_url}\n"
        )

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                response = await client.post(
                    RESEND_EMAILS_URL,
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "from": self.from_email,
                        "to": [to_email],
                        "subject": subject,
                        "html": html_body,
                        "text": text_body,
                    },
                )
        except httpx.HTTPError as exc:
            raise UpstreamServiceError(f"Unable to reach Resend API: {exc}") from exc

        if response.status_code >= 400:
            message = response.text
            try:
                err_json = response.json()
                message = err_json.get("message") or err_json.get("error") or message
            except ValueError:
                pass
            raise UpstreamServiceError(f"Resend API error ({response.status_code}): {message}")


def get_email_service(
    settings: Settings = Depends(get_settings),
) -> ResendEmailService:
    """FastAPI dependency returning a configured ResendEmailService."""
    return ResendEmailService(
        api_key=settings.resend_api_key,
        from_email=settings.resend_from_email,
    )
