from pydantic import BaseModel, ConfigDict, Field, model_validator

class Attachable(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")
    id: str = Field(alias="Id")
    filename: str = Field(alias="FileName")
    content_type: str = Field(alias="ContentType")
    attached_entity: tuple[str, str] | None = None  # (type, id) e.g. ("Bill", "100")

    @model_validator(mode="before")
    @classmethod
    def _unwrap_attachable_ref(cls, data):
        if isinstance(data, dict) and "AttachableRef" in data:
            refs = data["AttachableRef"] or []
            if refs and isinstance(refs, list):
                entity = refs[0].get("EntityRef") if isinstance(refs[0], dict) else None
                if entity:
                    data = {**data, "attached_entity": (entity.get("type"), entity.get("value"))}
        return data
