from pydantic import BaseModel, ConfigDict, Field

class Account(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")
    id: str = Field(alias="Id")
    sync_token: str = Field(alias="SyncToken")
    name: str = Field(alias="Name")
    account_type: str = Field(alias="AccountType")
    classification: str | None = Field(default=None, alias="Classification")
    active: bool = Field(default=True, alias="Active")
