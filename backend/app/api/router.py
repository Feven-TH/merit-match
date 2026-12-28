from typing import Annotated
from uuid import UUID
from fastapi import APIRouter, Depends
from app.core.auth import current_user, get_db
from app.db.client import Supabase
from app.repositories.profiles import Profiles
from app.schemas.profile import ProfileInput, ProfileOut

router = APIRouter(prefix="/api/v1")
User = Annotated[UUID, Depends(current_user)]
DB = Annotated[Supabase, Depends(get_db)]

@router.get("/auth/me", tags=["Authentication"])
async def me(user: User):
    return {"id": user}

@router.get("/profile", response_model=ProfileOut, tags=["Profile"])
async def get_profile(user: User, db: DB):
    return await Profiles(db).get(user)

@router.put("/profile", response_model=ProfileOut, tags=["Profile"])
async def put_profile(data: ProfileInput, user: User, db: DB):
    return await Profiles(db).put(user, data)

@router.patch("/profile", response_model=ProfileOut, tags=["Profile"])
async def patch_profile(data: ProfileInput, user: User, db: DB):
    return await Profiles(db).patch(user, data)
