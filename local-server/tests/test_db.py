import json

import httpx
import pytest

from app import db

ID = "11111111-2222-3333-4444-555555555555"


@pytest.fixture(autouse=True)
def env(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://x.supabase.co")
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "sb_secret_test")


def recorder(response_json, status=200):
    calls = []

    def handler(request: httpx.Request):
        calls.append(request)
        return httpx.Response(status, json=response_json)
    return calls, httpx.MockTransport(handler)


def test_list_uses_secret_key_header_not_bearer():
    calls, t = recorder([{"id": ID}])
    assert db.list_rows("campaigns", transport=t) == [{"id": ID}]
    req = calls[0]
    assert req.url.path == "/rest/v1/campaigns"
    assert req.headers["apikey"] == "sb_secret_test"
    assert "authorization" not in req.headers


def test_legacy_jwt_key_adds_bearer(monkeypatch):
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "eyJabc")
    calls, t = recorder([])
    db.list_rows("campaigns", transport=t)
    assert calls[0].headers["authorization"] == "Bearer eyJabc"


def test_update_strips_protected_fields_and_filters_by_id():
    calls, t = recorder([{"id": ID, "name": "a"}])
    db.update_row("campaigns", ID, {"id": "evil", "user_id": "x", "name": "a"}, transport=t)
    req = calls[0]
    assert req.method == "PATCH"
    assert req.url.params["id"] == f"eq.{ID}"
    assert json.loads(req.content) == {"name": "a"}


def test_rejects_unknown_table_and_bad_id():
    with pytest.raises(db.DBError):
        db.list_rows("users")
    with pytest.raises(db.DBError):
        db.get_row("campaigns", "1 or 1=1")


def test_missing_key_gives_clear_error(monkeypatch):
    monkeypatch.delenv("SUPABASE_SECRET_KEY")
    with pytest.raises(db.DBError, match="SUPABASE_SECRET_KEY"):
        db.list_rows("campaigns")


def test_http_error_raised():
    _, t = recorder({"message": "boom"}, status=400)
    with pytest.raises(db.DBError, match="400"):
        db.list_rows("campaigns", transport=t)


def test_url_with_rest_path_is_normalized(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://x.supabase.co/rest/v1/")
    calls, t = recorder([])
    db.list_rows("campaigns", transport=t)
    assert calls[0].url.path == "/rest/v1/campaigns"


def test_publishable_key_rejected_with_hint(monkeypatch):
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "sb_publishable_abc")
    with pytest.raises(db.DBError, match="sb_secret_"):
        db.list_rows("campaigns")
