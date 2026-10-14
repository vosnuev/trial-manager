"""체험단 자동화 로컬 서버 (맥에서만 실행).

웹앱(React)이 이 서버를 불러 브라우저 자동화·사진 처리·글 생성·네이버 발행을 한다.
오래 걸리는 작업(링크 읽기, 글 생성, 발행)은 job으로 돌리고 웹앱이 /api/jobs/{id}를 주기적으로 확인한다.
"""
from __future__ import annotations

import asyncio
import datetime as dt
import mimetypes
import re
import uuid
from pathlib import Path
from typing import Any

import httpx
from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

from . import config
from .browser import BROWSER_LOCK, LoginRequired, fetch_page
from .disclosure import parse_disclosure
from .draft import assemble_draft, generate_writing
from .media import MediaError, process_upload
from .validate import validate

app = FastAPI(title="trial-automation local server")
app.add_middleware(CORSMiddleware, allow_origins=config.ALLOWED_ORIGINS,
                   allow_methods=["*"], allow_headers=["*"])

ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
NAME_RE = re.compile(r"^[\w가-힣.-]{1,120}$")
JOBS: dict[str, dict[str, Any]] = {}


# ---------- 보안 ----------
def _check_token(token: str | None):
    if not config.LOCAL_TOKEN or token != config.LOCAL_TOKEN:
        raise HTTPException(401, "토큰이 없거나 틀렸습니다")


def require_token(x_trial_token: str | None = Header(default=None)):
    _check_token(x_trial_token)


def _campaign_dir(cid: str) -> Path:
    if not ID_RE.match(cid):
        raise HTTPException(400, "잘못된 캠페인 id")
    return config.DATA_DIR / cid


def _media_dir(cid: str) -> Path:
    return _campaign_dir(cid) / "media"


def _safe_file(directory: Path, name: str) -> Path:
    if not NAME_RE.match(name) or name.startswith("."):
        raise HTTPException(400, "잘못된 파일 이름")
    path = (directory / name).resolve()
    if path.parent != directory.resolve() or not path.is_file():
        raise HTTPException(404, "파일 없음")
    return path


def _kind(path: Path) -> str:
    return "video" if path.suffix.lower() in {".mp4", ".mov", ".m4v"} else "image"


# ---------- job ----------
def _start_job(kind: str, coro) -> str:
    jid = uuid.uuid4().hex[:12]
    JOBS[jid] = {"id": jid, "kind": kind, "status": "running", "log": [], "result": None, "error": None}

    async def runner():
        try:
            JOBS[jid]["result"] = await coro(JOBS[jid]["log"].append)
            JOBS[jid]["status"] = "done"
        except LoginRequired as e:
            JOBS[jid].update(status="error", error=f"{e} — 로그인 창에서 다시 로그인해 주세요")
        except Exception as e:  # 웹앱에 그대로 보여준다
            JOBS[jid].update(status="error", error=f"{type(e).__name__}: {e}")

    asyncio.get_running_loop().create_task(runner())
    return jid


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/api/jobs/{jid}", dependencies=[Depends(require_token)])
def job(jid: str):
    if jid not in JOBS:
        raise HTTPException(404, "작업 없음")
    return JOBS[jid]


# ---------- 링크 읽기 ----------
class UrlIn(BaseModel):
    url: str


def _http_url(url: str) -> str:
    if not re.match(r"^https?://", url or ""):
        raise HTTPException(400, "http(s) 링크만 가능합니다")
    return url


@app.post("/api/import", dependencies=[Depends(require_token)])
async def import_campaign(body: UrlIn):
    url = _http_url(body.url)

    async def work(log):
        from .extract import extract_campaign
        log("페이지 읽는 중")
        page = await fetch_page(url)
        log("정보 정리 중 (Claude)")
        data = await asyncio.to_thread(extract_campaign, page["text"], page["final_url"],
                                       dt.date.today().isoformat())
        data["campaign_link"] = url
        data["guide_raw"] = page["text"][:20000]
        banner = next((u for u in page["images"] if "gongjeong" in u), None)
        data["disclosure_image_url"] = banner
        return data

    return {"job": _start_job("import", work)}


@app.post("/api/place", dependencies=[Depends(require_token)])
async def place_info(body: UrlIn):
    url = _http_url(body.url)

    async def work(log):
        from .extract import summarize_place
        log("네이버 지도 읽는 중")
        page = await fetch_page(url)
        log("가게 정보 정리 중 (Claude)")
        info = await asyncio.to_thread(summarize_place, page["text"])
        info["naver_place_url"] = url
        return info

    return {"job": _start_job("place", work)}


# ---------- 사진·영상 ----------
def _item(cid: str, path: Path) -> dict:
    return {"name": path.name, "kind": _kind(path), "url": f"/files/{cid}/{path.name}"}


@app.get("/api/campaigns/{cid}/media", dependencies=[Depends(require_token)])
def list_media(cid: str):
    d = _media_dir(cid)
    items = sorted(d.iterdir(), key=lambda p: p.stat().st_mtime) if d.exists() else []
    return {"items": [_item(cid, p) for p in items if p.is_file() and not p.name.startswith(".")]}


@app.post("/api/campaigns/{cid}/media", dependencies=[Depends(require_token)])
async def upload_media(cid: str, files: list[UploadFile] = File(...)):
    d = _media_dir(cid)
    out, errors = [], []
    for f in files:
        try:
            res = await asyncio.to_thread(process_upload, await f.read(), f.filename or "file", d)
            out.append(_item(cid, Path(res["path"])))
        except MediaError as e:
            errors.append(f"{f.filename}: {e}")
    return {"items": out, "errors": errors}


@app.delete("/api/campaigns/{cid}/media/{name}", dependencies=[Depends(require_token)])
def delete_media(cid: str, name: str):
    _safe_file(_media_dir(cid), name).unlink()
    return {"ok": True}


@app.get("/files/{cid}/{name}")
def serve_file(cid: str, name: str, token: str | None = Query(default=None)):
    _check_token(token)  # <img src>는 헤더를 못 보내서 쿼리 토큰
    base = _campaign_dir(cid)
    for sub in ("media", "disclosure"):
        d = base / sub
        try:
            path = _safe_file(d, name)
        except HTTPException:
            continue
        return FileResponse(path, media_type=mimetypes.guess_type(path.name)[0])
    raise HTTPException(404, "파일 없음")


# ---------- 공정위 ----------
class DisclosureIn(BaseModel):
    raw: str


@app.post("/api/campaigns/{cid}/disclosure", dependencies=[Depends(require_token)])
async def set_disclosure(cid: str, body: DisclosureIn):
    parsed = parse_disclosure(body.raw)
    result = {"text": parsed["text"], "link": parsed["link"], "image": None}
    if parsed["image_url"]:
        async with httpx.AsyncClient(timeout=20, follow_redirects=True) as c:
            r = await c.get(parsed["image_url"])
            r.raise_for_status()
        ext = {"image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}.get(
            r.headers.get("content-type", "").split(";")[0], ".jpg")
        res = await asyncio.to_thread(process_upload, r.content, "banner" + ext, _campaign_dir(cid) / "disclosure")
        result["image"] = Path(res["path"]).name
    return result


@app.post("/api/campaigns/{cid}/disclosure/image", dependencies=[Depends(require_token)])
async def upload_disclosure_image(cid: str, file: UploadFile = File(...)):
    try:
        res = await asyncio.to_thread(process_upload, await file.read(), file.filename or "banner.png",
                                      _campaign_dir(cid) / "disclosure")
    except MediaError as e:
        raise HTTPException(400, str(e))
    return {"image": Path(res["path"]).name}


# ---------- 초안 ----------
class DraftIn(BaseModel):
    campaign: dict
    mission: dict = {}
    place_info: str = ""
    impressions: str = ""
    media: list[dict] = []          # [{name, section}]
    disclosure: dict = {}           # {image: name, text}


def _resolve_media(cid: str, media: list[dict]) -> list[dict]:
    d = _media_dir(cid)
    out = []
    for m in media:
        p = _safe_file(d, m["name"])
        out.append({"path": str(p), "kind": _kind(p), "section": m.get("section") or "etc"})
    return out


def _resolve_disclosure(cid: str, disc: dict) -> dict:
    image = None
    if disc.get("image"):
        image = str(_safe_file(_campaign_dir(cid) / "disclosure", disc["image"]))
    return {"image": image, "text": disc.get("text")}


@app.post("/api/campaigns/{cid}/draft", dependencies=[Depends(require_token)])
async def make_draft(cid: str, body: DraftIn):
    media = _resolve_media(cid, body.media)
    disclosure = _resolve_disclosure(cid, body.disclosure)

    async def work(log):
        log("글 쓰는 중 (Claude, 1~2분)")
        writing = await asyncio.to_thread(generate_writing, body.campaign, body.mission,
                                          body.place_info, body.impressions, media)
        draft = assemble_draft({**body.campaign, "disclosure": disclosure}, media, writing)
        return {"draft": _to_names(draft), "validation": validate(draft, body.mission)}

    return {"job": _start_job("draft", work)}


def _to_names(draft: dict) -> dict:
    """웹앱에는 절대경로 대신 파일 이름만 돌려준다."""
    def nm(p):
        return Path(p).name if p else p
    d = {**draft, "cover_image": nm(draft.get("cover_image")),
         "disclosure": {**(draft.get("disclosure") or {}), "image": nm((draft.get("disclosure") or {}).get("image"))}}
    blocks = []
    for b in draft["blocks"]:
        b = dict(b)
        if "files" in b:
            b["files"] = [nm(f) for f in b["files"]]
        if "file" in b:
            b["file"] = nm(b["file"])
        blocks.append(b)
    d["blocks"] = blocks
    return d


def _to_paths(cid: str, draft: dict) -> dict:
    md, dd = _media_dir(cid), _campaign_dir(cid) / "disclosure"
    d = dict(draft)
    if d.get("cover_image"):
        d["cover_image"] = str(_safe_file(md, d["cover_image"]))
    disc = dict(d.get("disclosure") or {})
    if disc.get("image"):
        disc["image"] = str(_safe_file(dd, disc["image"]))
    d["disclosure"] = disc
    blocks = []
    for b in d.get("blocks", []):
        b = dict(b)
        if b.get("type") == "image":
            b["files"] = [str(_safe_file(md, f)) for f in b["files"]]
        if b.get("type") == "video":
            b["file"] = str(_safe_file(md, b["file"]))
        blocks.append(b)
    d["blocks"] = blocks
    return d


class ValidateIn(BaseModel):
    draft: dict
    mission: dict = {}


@app.post("/api/validate", dependencies=[Depends(require_token)])
def validate_draft(body: ValidateIn):
    return validate(body.draft, body.mission)


# ---------- 발행 ----------
class PublishIn(BaseModel):
    draft: dict
    publish: bool = False


@app.post("/api/campaigns/{cid}/publish", dependencies=[Depends(require_token)])
async def publish(cid: str, body: PublishIn):
    draft = _to_paths(cid, body.draft)

    async def work(log):
        from .naver_publisher import run
        async with BROWSER_LOCK:
            res = await run(draft, publish=body.publish, log_sink=log,
                            shot_dir=_campaign_dir(cid) / "logs")
        if not res.ok:
            raise RuntimeError(res.error or "발행 실패")
        return {"published": res.published, "url": res.url}

    return {"job": _start_job("publish", work)}
