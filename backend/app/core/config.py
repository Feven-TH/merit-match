from pydantic import AnyHttpUrl, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    supabase_url: AnyHttpUrl
    supabase_publishable_key: SecretStr
    supabase_secret_key: SecretStr

    @model_validator(mode="after")
    def validate_keys(self):
        public = self.supabase_publishable_key.get_secret_value()
        secret = self.supabase_secret_key.get_secret_value()
        if not public or not secret or public == secret or public.startswith("YOUR_") or secret.startswith("YOUR_"):
            raise ValueError("Configure two distinct Supabase API keys")
        if public.startswith("sb_secret_") or secret.startswith("sb_publishable_"):
            raise ValueError("Supabase API keys are swapped")
        if self.supabase_url.scheme != "https" and self.supabase_url.host not in {"localhost", "127.0.0.1", "::1"}:
            raise ValueError("Use HTTPS for Supabase")
        return self

    @property
    def base_url(self):
        return str(self.supabase_url).rstrip("/")
