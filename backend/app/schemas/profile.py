from datetime import datetime
from typing import Any, Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field

class ProfileInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    full_name: str | None = Field(default=None, max_length=200)
    country_of_residence: str | None = Field(default=None, max_length=100)
    citizenships: list[str] = Field(default_factory=list, max_length=20)
    professional_summary: str | None = Field(default=None, max_length=10000)
    career_stage: Literal["student","new_graduate","early_career","other"] | None = None
    education: list[dict[str, Any]] = Field(default_factory=list, max_length=100)
    experience: list[dict[str, Any]] = Field(default_factory=list, max_length=100)
    skills: list[str | dict[str, Any]] = Field(default_factory=list, max_length=200)
    languages: list[str | dict[str, Any]] = Field(default_factory=list, max_length=50)
    preferences: dict[str, Any] = Field(default_factory=dict)

class ProfileOut(ProfileInput):
    model_config = ConfigDict(extra="ignore")
    id: UUID
    profile_revision: int
    created_at: datetime
    updated_at: datetime
