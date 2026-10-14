import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("TRIAL_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("TRIAL_LOCAL_TOKEN", "secret")
    import importlib
    import app.config, app.server
    importlib.reload(app.config)
    importlib.reload(app.server)
    return TestClient(app.server.app)


H = {"X-Trial-Token": "secret"}


def jpeg_bytes():
    buf = io.BytesIO()
    Image.new("RGB", (8, 8), (1, 2, 3)).save(buf, format="JPEG")
    return buf.getvalue()


def test_health_needs_no_token(client):
    assert client.get("/health").status_code == 200


def test_api_rejects_missing_or_wrong_token(client):
    assert client.get("/api/campaigns/abc/media").status_code == 401
    assert client.get("/api/campaigns/abc/media", headers={"X-Trial-Token": "nope"}).status_code == 401


def test_upload_list_serve_delete(client):
    r = client.post("/api/campaigns/c1/media", headers=H,
                    files=[("files", ("IMG_1.JPG", jpeg_bytes(), "image/jpeg"))])
    assert r.status_code == 200
    item = r.json()["items"][0]
    assert item["kind"] == "image"
    listed = client.get("/api/campaigns/c1/media", headers=H).json()["items"]
    assert [i["name"] for i in listed] == [item["name"]]
    f = client.get(f"/files/c1/{item['name']}", headers=H)
    assert f.status_code == 200 and f.headers["content-type"] == "image/jpeg"
    assert client.delete(f"/api/campaigns/c1/media/{item['name']}", headers=H).status_code == 200
    assert client.get("/api/campaigns/c1/media", headers=H).json()["items"] == []


def test_bad_campaign_id_and_traversal_rejected(client):
    assert client.get("/api/campaigns/..%2F..%2Fetc/media", headers=H).status_code in (400, 404)
    assert client.get("/files/c1/..%2F..%2Fsecret.txt", headers=H).status_code in (400, 404)


def test_files_need_token(client):
    client.post("/api/campaigns/c1/media", headers=H,
                files=[("files", ("a.jpg", jpeg_bytes(), "image/jpeg"))])
    name = client.get("/api/campaigns/c1/media", headers=H).json()["items"][0]["name"]
    assert client.get(f"/files/c1/{name}").status_code == 401


def test_validate_endpoint(client):
    draft = {"title": "x", "blocks": [{"type": "text", "text": "발산미용실 다녀왔어요"}], "cover_image": None}
    r = client.post("/api/validate", headers=H, json={"draft": draft, "mission": {"keywords": ["발산미용실"]}})
    assert r.status_code == 200
    assert r.json()["checks"][0]["ok"] is True


def test_query_token_no_longer_accepted_for_files(client):
    client.post("/api/campaigns/c1/media", headers=H,
                files=[("files", ("a.jpg", jpeg_bytes(), "image/jpeg"))])
    name = client.get("/api/campaigns/c1/media", headers=H).json()["items"][0]["name"]
    assert client.get(f"/files/c1/{name}", params={"token": "secret"}).status_code == 401


def test_publish_blocked_when_marker_exists(client, tmp_path):
    (tmp_path / "c1").mkdir(exist_ok=True)
    (tmp_path / "c1" / "published.json").write_text('{"url": "https://blog.naver.com/x/1"}')
    r = client.post("/api/campaigns/c1/publish", headers=H, json={"draft": {"title": "t", "blocks": []}, "publish": True})
    assert r.status_code == 409
    assert "blog.naver.com/x/1" in r.json()["detail"]


def test_db_endpoint_without_key_gives_400(client, monkeypatch):
    monkeypatch.delenv("SUPABASE_SECRET_KEY", raising=False)
    r = client.get("/api/db/campaigns", headers=H)
    assert r.status_code == 400 and "SUPABASE_SECRET_KEY" in r.json()["detail"]
