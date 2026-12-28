from uuid import UUID
from fastapi import HTTPException
from app.db.client import Supabase
from app.schemas.profile import ProfileInput

class Profiles:
    def __init__(self, db: Supabase):
        self.db = db

    async def get(self, user_id: UUID):
        rows = await self.db.profiles("GET", params={"id": f"eq.{user_id}", "select": "*", "limit": 1})
        if not rows:
            raise HTTPException(404, "Profile not created; use PUT /api/v1/profile")
        return rows[0]

    async def put(self, user_id: UUID, data: ProfileInput):
        # UUID comes exclusively from verified Supabase Auth.
        rows = await self.db.profiles("POST", params={"on_conflict": "id"},
            headers={"Prefer": "resolution=merge-duplicates,return=representation"},
            json={**data.model_dump(mode="json"), "id": str(user_id)})
        if not rows:
            raise HTTPException(503, "Profile write returned no data")
        return rows[0]

    async def patch(self, user_id: UUID, data: ProfileInput):
        payload = data.model_dump(mode="json", exclude_unset=True)
        if not payload:
            return await self.get(user_id)
        rows = await self.db.profiles("PATCH", params={"id": f"eq.{user_id}"},
                                      headers={"Prefer": "return=representation"}, json=payload)
        if not rows:
            raise HTTPException(404, "Profile not created; use PUT /api/v1/profile")
        return rows[0]
