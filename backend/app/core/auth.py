from uuid import UUID
from typing import Annotated
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.db.client import Supabase

bearer = HTTPBearer(auto_error=False)

def get_db(request: Request) -> Supabase:
    return request.app.state.supabase

async def current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    db: Annotated[Supabase, Depends(get_db)],
) -> UUID:
    if credentials is None:
        raise HTTPException(401, "Bearer access token required", headers={"WWW-Authenticate": "Bearer"})
    return await db.verify_user(credentials.credentials)
