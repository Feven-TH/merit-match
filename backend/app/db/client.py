from uuid import UUID
import httpx
from fastapi import HTTPException
from app.core.config import Settings

class Supabase:
    def __init__(self, settings: Settings, http: httpx.AsyncClient):
        self.settings = settings
        self.http = http
        key = settings.supabase_secret_key.get_secret_value()
        self.admin_headers = {"apikey": key}
        if key.startswith("eyJ"):  # Legacy service_role JWT.
            self.admin_headers["Authorization"] = f"Bearer {key}"

    async def verify_user(self, token: str) -> UUID:
        try:
            r = await self.http.get(
                f"{self.settings.base_url}/auth/v1/user",
                headers={"apikey": self.settings.supabase_publishable_key.get_secret_value(),
                         "Authorization": f"Bearer {token}"},
            )
        except httpx.RequestError:
            raise HTTPException(503, "Authentication service unavailable") from None
        if r.status_code in (401, 403):
            raise HTTPException(401, "Invalid or expired access token", headers={"WWW-Authenticate": "Bearer"})
        if not r.is_success:
            raise HTTPException(503, "Authentication service unavailable")
        try:
            data = r.json()
            if data.get("role") != "authenticated" or data.get("is_anonymous", False):
                raise ValueError
            return UUID(data["id"])
        except (ValueError, KeyError, TypeError, AttributeError):
            raise HTTPException(401, "Invalid authenticated user", headers={"WWW-Authenticate": "Bearer"}) from None

    async def profiles(self, method: str, **kwargs):
        # This privileged request never uses the caller's token; repositories enforce ownership.
        headers = {**self.admin_headers, **kwargs.pop("headers", {})}
        try:
            r = await self.http.request(method, f"{self.settings.base_url}/rest/v1/profiles",
                                        headers=headers, **kwargs)
            r.raise_for_status()
            data = r.json()
            if not isinstance(data, list):
                raise ValueError
            return data
        except (httpx.HTTPError, ValueError):
            # Avoid returning database internals or secrets.
            raise HTTPException(503, "Database request failed; check configuration or availability") from None
