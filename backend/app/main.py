from contextlib import asynccontextmanager
import httpx
from fastapi import FastAPI
from app.api.router import router
from app.core.config import Settings
from app.db.client import Supabase

def create_app(settings: Settings | None = None, transport: httpx.AsyncBaseTransport | None = None):
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        config = settings or Settings()
        async with httpx.AsyncClient(timeout=10.0, transport=transport, follow_redirects=False) as client:
            app.state.supabase = Supabase(config, client)
            yield

    app = FastAPI(title="Merit Match", version="0.1.0", lifespan=lifespan)
    app.include_router(router)

    @app.get("/health", tags=["Health"])
    async def health():
        return {"status": "ok"}

    @app.get("/health/ready", tags=["Health"])
    async def ready():
        await app.state.supabase.profiles("GET", params={"select": "id", "limit": 1})
        return {"status": "ready"}

    return app

app = create_app()
