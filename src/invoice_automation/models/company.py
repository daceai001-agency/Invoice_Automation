from pydantic import BaseModel, ConfigDict, Field

class CompanyInfo(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")
    id: str = Field(alias="Id")
    sync_token: str = Field(alias="SyncToken")
    company_name: str = Field(alias="CompanyName")
    legal_name: str | None = Field(default=None, alias="LegalName")
    country: str | None = Field(default=None, alias="Country")
