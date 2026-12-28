import json
import unittest
from datetime import datetime, timezone
from uuid import UUID
import httpx
from fastapi.testclient import TestClient
from app.main import create_app
from app.core.config import Settings

A = "11111111-1111-1111-1111-111111111111"
B = "22222222-2222-2222-2222-222222222222"
CONFIG = Settings(supabase_url="https://example.supabase.co",
                  supabase_publishable_key="sb_publishable_test", supabase_secret_key="sb_secret_test")
class FoundationTests(unittest.TestCase):
    def setUp(self):
        self.rows = {}
        self.last_write = None
        self.client = TestClient(create_app(CONFIG, httpx.MockTransport(self.remote)))
        self.client.__enter__()
    def tearDown(self):
        self.client.__exit__(None,None,None)
    def remote(self, req):
        if req.url.path == "/auth/v1/user":
            self.assertEqual(req.headers["apikey"], "sb_publishable_test")
            token = req.headers.get("authorization")
            if token not in ("Bearer a", "Bearer b"):
                return httpx.Response(401)
            return httpx.Response(200,json={"id": A if token=="Bearer a" else B, "role":"authenticated"})
        self.assertEqual(req.headers["apikey"],"sb_secret_test")
        self.assertNotIn("authorization", req.headers)
        if req.method == "POST":
            row=json.loads(req.content)
            now=datetime.now(timezone.utc).isoformat()
            self.rows[row["id"]] = {**row,"profile_revision":1,"created_at":now,"updated_at":now}
            self.last_write=row["id"]
            return httpx.Response(201,json=[self.rows[row["id"]]])
        filt=req.url.params.get("id")
        if filt is None:
            return httpx.Response(200,json=[])
        uid=filt.removeprefix("eq.")
        if uid not in self.rows:
            return httpx.Response(200,json=[])
        if req.method=="PATCH":
            self.rows[uid].update(json.loads(req.content))
        return httpx.Response(200,json=[self.rows[uid]])
    def test_health(self):
        self.assertEqual(self.client.get("/health").status_code,200)
        self.assertEqual(self.client.get("/health/ready").status_code,200)
    def test_missing_token(self):
        self.assertEqual(self.client.get("/api/v1/profile").status_code,401)
    def test_invalid_token(self):
        self.assertEqual(self.client.get("/api/v1/auth/me",headers={"Authorization":"Bearer invalid"}).status_code,401)
    def test_authenticated_identity(self):
        self.assertEqual(self.client.get("/api/v1/auth/me",headers={"Authorization":"Bearer a"}).json()["id"],A)
    def test_profile_isolation(self):
        a={"Authorization":"Bearer a"}; b={"Authorization":"Bearer b"}
        result=self.client.put("/api/v1/profile",headers=a,json={"full_name":"Alice"})
        self.assertEqual(result.status_code,200)
        self.assertEqual(self.last_write,A)
        self.assertEqual(self.client.get("/api/v1/profile",headers=b).status_code,404)
        self.assertEqual(self.client.patch("/api/v1/profile",headers=b,json={"full_name":"Hacked"}).status_code,404)
        self.assertEqual(self.client.get("/api/v1/profile",headers=a).json()["full_name"],"Alice")
        self.assertEqual(self.client.patch("/api/v1/profile",headers=a,json={"skills":["Python"]}).json()["skills"],["Python"])
    def test_reject_forged_id(self):
        r=self.client.put("/api/v1/profile",headers={"Authorization":"Bearer a"},json={"id":B,"full_name":"Wrong"})
        self.assertEqual(r.status_code,422)
        self.assertIsNone(self.last_write)
    def test_reject_invalid_shape(self):
        r=self.client.put("/api/v1/profile",headers={"Authorization":"Bearer a"},json={"education":{}})
        self.assertEqual(r.status_code,422)

if __name__ == "__main__":
    unittest.main()
