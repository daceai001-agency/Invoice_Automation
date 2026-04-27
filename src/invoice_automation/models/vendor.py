from pydantic import BaseModel, ConfigDict, Field, model_validator

class Vendor(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    id: str | None = Field(default=None, alias="Id")
    sync_token: str | None = Field(default=None, alias="SyncToken")
    display_name: str = Field(alias="DisplayName")
    primary_email: str | None = Field(default=None)
    active: bool = Field(default=True, alias="Active")

    @model_validator(mode="before")
    @classmethod
    def _unwrap_email(cls, data):
        if isinstance(data, dict) and "PrimaryEmailAddr" in data:
            email_field = data["PrimaryEmailAddr"]
            if isinstance(email_field, dict):
                data = {**data, "primary_email": email_field.get("Address")}
        return data

    def to_create_payload(self) -> dict:
        out: dict = {"DisplayName": self.display_name}
        if self.primary_email:
            out["PrimaryEmailAddr"] = {"Address": self.primary_email}
        return out
