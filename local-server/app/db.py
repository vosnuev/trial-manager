"""Supabase DB 접근 (맥 로컬 서버 전용).

브라우저에는 키를 두지 않는다. 서버가 Infisical로 주입된 비밀 키로 PostgREST를 직접 부른다.
비밀 키는 RLS를 우회하므로 이 서버(127.0.0.1 + 토큰) 밖으로 절대 내보내지 않는다.
"""
from __future__ import annotations

import os
import re
from urllib.parse import urlparse

import httpx

TABLES = {"campaigns", "blocked_times"}
UUID_RE = re.compile(r"^[0-9a-f-]{36}$")


class DBError(RuntimeError):
    pass


def _conf() -> tuple[str, str]:
    url = os.environ.get("SUPABASE_URL") or os.environ.get("VITE_SUPABASE_URL")
    key = os.environ.get("SUPABASE_SECRET_KEY")
    if not url or not key:
        raise DBError("SUPABASE_SECRET_KEY가 없습니다. Infisical dev 환경에 넣고 서버를 다시 켜 주세요.")
    if key.startswith("sb_publishable_"):
        raise DBError("SUPABASE_SECRET_KEY에 공개 키(sb_publishable_)가 들어 있어요. "
                      "Supabase → API Keys → Secret keys의 sb_secret_ 키로 바꿔 주세요.")
    # 값이 'https://x.supabase.co/rest/v1/'처럼 경로까지 들어 있어도 호스트만 쓴다
    p = urlparse(url)
    return f"{p.scheme}://{p.netloc}", key


def _headers(key: str) -> dict:
    h = {"apikey": key, "Content-Type": "application/json", "Prefer": "return=representation"}
    if key.startswith("eyJ"):  # 예전 service_role JWT 키
        h["Authorization"] = f"Bearer {key}"
    return h


def _client(transport: httpx.BaseTransport | None = None) -> httpx.Client:
    url, key = _conf()
    return httpx.Client(base_url=f"{url}/rest/v1", headers=_headers(key), timeout=20, transport=transport)


def _check(table: str, row_id: str | None = None):
    if table not in TABLES:
        raise DBError(f"허용되지 않은 테이블: {table}")
    if row_id is not None and not UUID_RE.match(row_id):
        raise DBError("잘못된 id")


def _raise(r: httpx.Response):
    if r.status_code >= 400:
        raise DBError(f"DB 오류 {r.status_code}: {r.text[:300]}")


def list_rows(table: str, transport=None) -> list[dict]:
    _check(table)
    with _client(transport) as c:
        r = c.get(f"/{table}", params={"select": "*", "order": "created_at.desc"})
    _raise(r)
    return r.json()


def get_row(table: str, row_id: str, transport=None) -> dict:
    _check(table, row_id)
    with _client(transport) as c:
        r = c.get(f"/{table}", params={"select": "*", "id": f"eq.{row_id}"})
    _raise(r)
    rows = r.json()
    if not rows:
        raise DBError("없음")
    return rows[0]


def create_row(table: str, data: dict, transport=None) -> dict:
    _check(table)
    data = {k: v for k, v in data.items() if k not in ("id", "created_at", "updated_at", "user_id")}
    with _client(transport) as c:
        r = c.post(f"/{table}", json=data)
        if r.status_code >= 400 and "color" in r.text and "color" in data:
            data.pop("color", None)
            r = c.post(f"/{table}", json=data)
    _raise(r)
    return r.json()[0]


def update_row(table: str, row_id: str, data: dict, transport=None) -> dict:
    _check(table, row_id)
    data = {k: v for k, v in data.items() if k not in ("id", "created_at", "updated_at", "user_id")}
    with _client(transport) as c:
        r = c.patch(f"/{table}", params={"id": f"eq.{row_id}"}, json=data)
        if r.status_code >= 400 and "color" in r.text and "color" in data:
            data.pop("color", None)
            r = c.patch(f"/{table}", params={"id": f"eq.{row_id}"}, json=data)
    _raise(r)
    rows = r.json()
    if not rows:
        raise DBError("없음")
    return rows[0]


def delete_row(table: str, row_id: str, transport=None) -> None:
    _check(table, row_id)
    with _client(transport) as c:
        r = c.delete(f"/{table}", params={"id": f"eq.{row_id}"})
    _raise(r)
