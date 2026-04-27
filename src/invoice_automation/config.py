from typing import Literal
from pydantic import Field, SecretStr, computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict

AUTH_URL = "https://appcenter.intuit.com/connect/oauth2"
TOKEN_URL = "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer"
SCOPE = "com.intuit.quickbooks.accounting"


class QBOConfig(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="QBO_SANDBOX_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    client_id: str
    client_secret: SecretStr
    realm_id: str
    redirect_uri: str = "http://localhost:8000/callback"
    minor_version: int = 75
    # NB: explicit alias bypasses env_prefix — QBO_ENVIRONMENT (not QBO_SANDBOX_ENVIRONMENT)
    environment: Literal["sandbox", "production"] = Field(
        default="sandbox", validation_alias="QBO_ENVIRONMENT"
    )

    @computed_field  # type: ignore[misc]
    @property
    def api_base(self) -> str:
        if self.environment == "production":
            return "https://quickbooks.api.intuit.com"
        return "https://sandbox-quickbooks.api.intuit.com"
