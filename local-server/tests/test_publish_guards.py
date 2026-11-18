from unittest.mock import AsyncMock, MagicMock

import pytest

from .test_server import client, H


def draft():
    return {"title": "후기", "blocks": [{"type": "text", "text": "본문"}],
            "disclosure": {"text": "제품을 제공받았습니다."}, "use_template": False}


def test_publish_rechecks_saved_mission(client, monkeypatch):
    import app.db, app.server
    monkeypatch.setattr(app.db, "get_row", lambda *args: {"mission": {"min_chars": 100}, "keywords": ["필수단어"]})
    start = MagicMock()
    monkeypatch.setattr(app.server, "_start_job", start)
    r = client.post("/api/campaigns/c1/publish", headers=H,
                    json={"draft": draft(), "publish": True, "mission": {}})
    assert r.status_code == 422
    assert "필수단어" in r.json()["detail"]
    start.assert_not_called()


def test_publish_requires_disclosure_even_when_mission_omits_it(client, monkeypatch):
    import app.db, app.server
    monkeypatch.setattr(app.db, "get_row", lambda *args: {"mission": {"disclosure_required": False}})
    start = MagicMock()
    monkeypatch.setattr(app.server, "_start_job", start)
    d = draft()
    d["disclosure"] = {}
    r = client.post("/api/campaigns/c1/publish", headers=H, json={"draft": d, "publish": True})
    assert r.status_code == 422
    start.assert_not_called()


def test_valid_publish_starts_job(client, monkeypatch):
    import app.db, app.server
    monkeypatch.setattr(app.db, "get_row", lambda *args: {"mission": {"min_chars": 2}})
    monkeypatch.setattr(app.server, "_start_job", lambda *args: "checked")
    r = client.post("/api/campaigns/c1/publish", headers=H, json={"draft": draft(), "publish": True})
    assert r.status_code == 200 and r.json()["job"] == "checked"


def test_publish_stops_when_saved_mission_is_unavailable(client, monkeypatch):
    import app.db, app.server
    def unavailable(*args):
        raise app.db.DBError("가이드를 불러올 수 없습니다")
    monkeypatch.setattr(app.db, "get_row", unavailable)
    start = MagicMock()
    monkeypatch.setattr(app.server, "_start_job", start)
    r = client.post("/api/campaigns/c1/publish", headers=H, json={"draft": draft(), "publish": True})
    assert r.status_code == 400
    start.assert_not_called()


def test_save_draft_does_not_require_mission_pass(client, monkeypatch):
    import app.db, app.server
    get = MagicMock(side_effect=AssertionError("임시저장은 DB 검증을 요구하지 않음"))
    monkeypatch.setattr(app.db, "get_row", get)
    monkeypatch.setattr(app.server, "_start_job", lambda *args: "saved")
    r = client.post("/api/campaigns/c1/publish", headers=H, json={"draft": draft(), "publish": False})
    assert r.status_code == 200
    get.assert_not_called()


@pytest.mark.parametrize("template", [False, True])
def test_publisher_outputs_disclosure_in_both_modes(monkeypatch, template):
    import asyncio
    import app.naver_publisher as module
    page = MagicMock()
    page.url = "https://blog.naver.com/test"
    page.goto = AsyncMock()
    page.wait_for_timeout = AsyncMock()
    frame = MagicMock()
    frame.locator.return_value.count = AsyncMock(return_value=1)
    page.frame.return_value = frame
    context = MagicMock(pages=[page])
    context.close = AsyncMock()
    chromium = MagicMock()
    chromium.launch_persistent_context = AsyncMock(return_value=context)
    manager = MagicMock()
    manager.__aenter__ = AsyncMock(return_value=MagicMock(chromium=chromium))
    manager.__aexit__ = AsyncMock(return_value=False)
    monkeypatch.setattr(module, "async_playwright", lambda: manager)
    publisher = MagicMock()
    for name in ("close_popups", "apply_template", "title", "disclosure_top", "text", "save_draft"):
        setattr(publisher, name, AsyncMock())
    monkeypatch.setattr(module, "Publisher", lambda *args, **kwargs: publisher)
    d = {**draft(), "use_template": template}
    result = asyncio.run(module.run(d, publish=False))
    assert result.ok, result.error
    publisher.disclosure_top.assert_awaited_once_with(None, d["disclosure"]["text"])
    calls = [call[0] for call in publisher.mock_calls]
    assert calls.index("disclosure_top") < calls.index("text")
