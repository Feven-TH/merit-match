"""Local testing only: sign in through Supabase Auth and print a short-lived access token."""
from getpass import getpass
import httpx
from app.core.config import Settings

def main():
    settings = Settings()
    email = input("Email: ").strip()
    password = getpass("Password: ")
    try:
        r = httpx.post(
            f"{settings.base_url}/auth/v1/token",
            params={"grant_type": "password"},
            headers={"apikey": settings.supabase_publishable_key.get_secret_value()},
            json={"email": email, "password": password},
            timeout=15,
            follow_redirects=False,
        )
    except httpx.RequestError:
        raise SystemExit("Unable to reach Supabase Auth.") from None
    if not r.is_success:
        raise SystemExit(f"Login failed ({r.status_code}). Check email, password, and confirmation.")
    token = r.json().get("access_token")
    if not token:
        raise SystemExit("No access token returned.")
    print("Paste this short-lived token into Swagger Authorize. Do not share it:")
    print(token)

if __name__ == "__main__":
    main()
