"""체험단 자동화 로컬 서버 (맥에서만 실행).

웹앱(React)이 이 서버를 불러 브라우저 자동화·사진 처리·글 생성·네이버 발행을 한다.
오래 걸리는 작업(링크 읽기, 글 생성, 발행)은 job으로 돌리고 웹앱이 /api/jobs/{id}를 주기적으로 확인한다.
"""
from __future__ import annotations

import asyncio
import datetime as dt
import json
import mimetypes
import re
import tempfile
import time
import uuid
from pathlib import Path
from typing import Any

import httpx
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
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


VIDEO_SUFFIX = {".mp4", ".mov", ".m4v"}


def _kind(path: Path) -> str:
    return "video" if path.suffix.lower() in VIDEO_SUFFIX else "image"


def _gif_of(video: Path) -> Path | None:
    g = video.with_suffix(".gif")
    return g if g.is_file() else None


def _is_video_gif(path: Path) -> bool:
    """영상에서 만든 GIF인지 (같은 이름의 영상이 있으면)."""
    return path.suffix.lower() == ".gif" and any(path.with_suffix(s).is_file() for s in VIDEO_SUFFIX)


# ---------- job ----------
JOB_TIMEOUT = {"login": 1260, "import": 240, "place": 240, "draft": 480, "publish": 1800}
TASKS: set[asyncio.Task] = set()  # 이벤트 루프는 태스크를 약참조만 하므로 직접 붙잡아 둔다


def _gc_jobs(max_age_s: int = 6 * 3600):
    now = time.time()
    for jid in [j for j, v in JOBS.items() if v["status"] != "running" and now - v["created"] > max_age_s]:
        JOBS.pop(jid, None)


def _start_job(kind: str, coro, extra: dict | None = None) -> str:
    _gc_jobs()
    jid = uuid.uuid4().hex[:12]
    JOBS[jid] = {"id": jid, "kind": kind, "status": "running", "log": [], "result": None,
                 "error": None, "created": time.time(), **(extra or {})}

    async def runner():
        try:
            JOBS[jid]["result"] = await asyncio.wait_for(coro(JOBS[jid]["log"].append), JOB_TIMEOUT.get(kind, 600))
            JOBS[jid]["status"] = "done"
        except asyncio.TimeoutError:
            JOBS[jid].update(status="error", error=f"시간 초과 ({JOB_TIMEOUT.get(kind)}초)")
        except LoginRequired as e:
            JOBS[jid].update(status="error", error=f"{e} — 로그인 창에서 다시 로그인해 주세요")
        except Exception as e:  # 웹앱에 그대로 보여준다
            JOBS[jid].update(status="error", error=f"{type(e).__name__}: {e}")

    task = asyncio.get_running_loop().create_task(runner())
    TASKS.add(task)
    task.add_done_callback(TASKS.discard)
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


class ImportIn(BaseModel):
    url: str | None = None
    text: str | None = None


@app.post("/api/import", dependencies=[Depends(require_token)])
async def import_campaign(body: ImportIn):
    raw_url = (body.url or "").strip()
    raw_text = (body.text or "").strip()
    if not raw_url and not raw_text:
        raise HTTPException(400, "링크 또는 텍스트를 입력해 주세요.")

    async def work(log):
        from .extract import extract_campaign, normalize_channel
        page_text = raw_text
        page_url = raw_url
        page_title = ""
        banner = None

        if raw_url:
            log("페이지 읽는 중")
            page = await fetch_page(_http_url(raw_url))
            if len(page["text"].strip()) < 300 and not raw_text:
                raise RuntimeError("페이지 내용을 제대로 읽지 못했어요. 텍스트를 직접 복사해서 붙여넣어 주세요.")
            page_text = page["text"]
            page_url = page["final_url"]
            page_title = page.get("title", "")
            banner = next((u for u in page.get("images", []) if "gongjeong" in u), None)

        log("정보 정리 중 (AI)")
        data = await asyncio.to_thread(extract_campaign, page_text, page_url,
                                       dt.date.today().isoformat())
        data["channel"] = normalize_channel(data.get("channel"), page_title + " " + (data.get("name") or ""))
        if not data.get("name"):
            raise RuntimeError("체험단 이름을 찾지 못했어요. 텍스트에 가게 이름이 포함되어 있는지 확인해 주세요.")
        data["campaign_link"] = raw_url or ""
        data["guide_raw"] = page_text[:20000]
        data["disclosure_image_url"] = banner

        # 네이버 지도에서 주소 및 근처역 정보 자동 보강
        query = data.get("visit_address") or data.get("name")
        if query:
            try:
                from .browser import find_place
                log(f"네이버 지도에서 '{query}' 위치 정보 찾는 중")
                pid = await find_place(query)
                if pid:
                    place_page = await fetch_page(f"https://m.place.naver.com/place/{pid}/home")
                    from .extract import summarize_place, store_links
                    pinfo = await asyncio.to_thread(summarize_place, place_page["text"])
                    data["place_info"] = pinfo
                    data["naver_place_url"] = f"https://map.naver.com/p/entry/place/{pid}"
                    if pinfo.get("address") and not data.get("visit_address"):
                        data["visit_address"] = pinfo["address"]
                    if pinfo.get("station_exit"):
                        st_m = re.search(r"([\w가-힣]+역)", pinfo["station_exit"])
                        if st_m:
                            st_name = st_m.group(1).replace("역", "")
                            data["nearby_stations"] = [{"text": st_name, "color": "#00A84D"}]
            except Exception as e:
                log(f"네이버 지도 보강 생략 ({e})")

        return data

    return {"job": _start_job("import", work)}


class PlaceIn(BaseModel):
    url: str | None = None     # 네이버 지도 링크
    query: str | None = None   # 또는 가게 이름


@app.post("/api/place", dependencies=[Depends(require_token)])
async def place_info(body: PlaceIn):
    from .browser import find_place, is_naver_map_url, place_id_from
    url = (body.url or "").strip()
    query = (body.query or "").strip()
    if url and not is_naver_map_url(_http_url(url)):
        raise HTTPException(400, "네이버 지도 링크가 아니에요. naver.me / map.naver.com 링크나 가게 이름을 넣어 주세요.")
    if not url and not query:
        raise HTTPException(400, "네이버 지도 링크나 가게 이름을 넣어 주세요.")

    async def work(log):
        from .extract import summarize_place
        target = url
        if not target:
            log(f"네이버 지도에서 '{query}' 찾는 중")
            pid = await find_place(query)
            if not pid:
                raise RuntimeError(f"네이버 지도에서 '{query}'를 찾지 못했어요. 지도 링크를 직접 넣어 주세요.")
            target = f"https://m.place.naver.com/place/{pid}/home"
        log("가게 정보 읽는 중")
        page = await fetch_page(target)
        pid = place_id_from(page["final_url"]) or place_id_from(target)
        log("가게 정보 정리 중 (Claude)")
        info = await asyncio.to_thread(summarize_place, page["text"])
        from .extract import store_links
        info["links"] = store_links(page["text"], page.get("links", []))
        # 블로그 링크 카드용 정식 주소
        info["naver_place_url"] = f"https://map.naver.com/p/entry/place/{pid}" if pid else (url or target)
        return info

    return {"job": _start_job("place", work)}


class LoginIn(BaseModel):
    sites: list[str]


@app.get("/api/login-sites", dependencies=[Depends(require_token)])
def login_sites():
    from .browser import LOGIN_SITES
    return [{"key": k, "name": v[0]} for k, v in LOGIN_SITES.items()]


@app.post("/api/login-window", dependencies=[Depends(require_token)])
async def login_window(body: LoginIn):
    from .browser import LOGIN_SITES, open_login_window
    sites = [s for s in body.sites if s in LOGIN_SITES]
    if not sites:
        raise HTTPException(400, "사이트를 골라 주세요")
    return {"job": _start_job("login", lambda log: open_login_window(sites, log))}


# ---------- 사진·영상 ----------
def _meta_path(cid: str) -> Path:
    return _campaign_dir(cid) / "media_meta.json"


def _load_meta(cid: str) -> dict:
    p = _meta_path(cid)
    return json.loads(p.read_text()) if p.exists() else {}


def _save_meta(cid: str, meta: dict):
    p = _meta_path(cid)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(meta, ensure_ascii=False))


def _item(cid: str, path: Path, meta: dict | None = None) -> dict:
    m = (meta if meta is not None else _load_meta(cid)).get(path.name, {})
    item = {"name": path.name, "kind": _kind(path), "url": f"/files/{cid}/{path.name}",
            "mosaic": bool(m.get("mosaic")), "faces": m.get("faces")}
    preview = path
    if item["kind"] == "video":
        g = _gif_of(path)
        item["gif"] = g.name if g else None
        preview = g or path
    item["v"] = int(preview.stat().st_mtime) if preview.exists() else 0  # 모자이크를 바꾸면 미리보기 새로고침
    return item


def _apply_mosaic(cid: str, path: Path, on: bool) -> dict:
    """사진: 원본 보관 후 모자이크/복원. 영상: 원본 영상은 그대로, GIF만 모자이크본/원본으로 다시 만든다."""
    from . import faces
    from .media import make_gif
    originals = _campaign_dir(cid) / "originals"
    if _kind(path) == "image":
        result = faces.set_mosaic(path, originals, on)
    else:
        gif = path.with_suffix(".gif")
        if on:
            with tempfile.TemporaryDirectory() as td:
                tmp = Path(td) / "mosaic.mp4"
                found = faces.mosaic_video(path, tmp)
                make_gif(tmp, gif)
            result = {"faces": found, "mosaic": True}
        else:
            make_gif(path, gif)
            result = {"faces": None, "mosaic": False}
    meta = _load_meta(cid)
    meta[path.name] = result
    _save_meta(cid, meta)
    return result


@app.get("/api/campaigns/{cid}/media", dependencies=[Depends(require_token)])
def list_media(cid: str):
    d = _media_dir(cid)
    items = sorted(d.iterdir(), key=lambda p: p.stat().st_ctime) if d.exists() else []
    meta = _load_meta(cid)
    # 영상에서 만든 GIF는 영상 항목에 붙여서 보여준다 (따로 나열하지 않음)
    return {"items": [_item(cid, p, meta) for p in items
                      if p.is_file() and not p.name.startswith(".") and not _is_video_gif(p)]}


@app.post("/api/campaigns/{cid}/media", dependencies=[Depends(require_token)])
async def upload_media(cid: str, files: list[UploadFile] = File(...), mosaic: bool = Form(False)):
    d = _media_dir(cid)
    out, errors = [], []
    for f in files:
        try:
            res = await asyncio.to_thread(process_upload, await f.read(), f.filename or "file", d)
            path = Path(res["path"])
            if mosaic and not path.suffix.lower() == ".gif":  # 체크한 경우에만 얼굴 모자이크
                await asyncio.to_thread(_apply_mosaic, cid, path, True)
            out.append(_item(cid, path))
        except Exception as e:  # 한 파일 실패가 나머지 결과를 잃게 하지 않는다
            errors.append(f"{f.filename}: {e}")
    return {"items": out, "errors": errors}


@app.delete("/api/campaigns/{cid}/media/{name}", dependencies=[Depends(require_token)])
def delete_media(cid: str, name: str):
    path = _safe_file(_media_dir(cid), name)
    if _kind(path) == "video" and _gif_of(path):
        _gif_of(path).unlink()
    (_campaign_dir(cid) / "originals" / name).unlink(missing_ok=True)
    meta = _load_meta(cid)
    if meta.pop(name, None) is not None:
        _save_meta(cid, meta)
    path.unlink()
    return {"ok": True}


class MosaicIn(BaseModel):
    on: bool


@app.post("/api/campaigns/{cid}/media/{name}/mosaic", dependencies=[Depends(require_token)])
async def toggle_mosaic(cid: str, name: str, body: MosaicIn):
    path = _safe_file(_media_dir(cid), name)
    if path.suffix.lower() == ".gif":
        raise HTTPException(400, "움짤(GIF) 파일은 모자이크를 지원하지 않아요")
    await asyncio.to_thread(_apply_mosaic, cid, path, body.on)
    return _item(cid, path)


@app.get("/files/{cid}/{name}", dependencies=[Depends(require_token)])
def serve_file(cid: str, name: str):
    # <img src>는 헤더를 못 보내지만, Vite 프록시가 서버 쪽에서 토큰 헤더를 붙여 준다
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
        try:
            async with httpx.AsyncClient(timeout=20, follow_redirects=True) as c:
                r = await c.get(parsed["image_url"])
                r.raise_for_status()
            if len(r.content) > 5 * 1024 * 1024:
                raise MediaError("배너 이미지가 5MB를 넘습니다")
            ext = {"image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}.get(
                r.headers.get("content-type", "").split(";")[0], ".jpg")
            res = await asyncio.to_thread(process_upload, r.content, "banner" + ext, _campaign_dir(cid) / "disclosure")
            result["image"] = Path(res["path"]).name
        except (httpx.HTTPError, MediaError) as e:
            raise HTTPException(400, f"배너 이미지를 가져오지 못했어요: {e}")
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
        sec = m.get("section") or "etc"
        out.append({"path": str(p), "kind": _kind(p), "section": sec})
        if _kind(p) == "video" and _gif_of(p):
            out.append({"path": str(_gif_of(p)), "kind": "gif", "section": sec})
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


def _publish_marker(cid: str) -> Path:
    return _campaign_dir(cid) / "published.json"


@app.post("/api/campaigns/{cid}/publish", dependencies=[Depends(require_token)])
async def publish(cid: str, body: PublishIn):
    # 같은 캠페인의 발행 작업은 하나만 (맥·아이폰 동시 클릭, 재시도로 인한 중복 발행 방지)
    for j in JOBS.values():
        if j["kind"] == "publish" and j.get("cid") == cid and j["status"] == "running":
            return {"job": j["id"], "already_running": True}
    marker = _publish_marker(cid)
    if body.publish and marker.exists():
        info = json.loads(marker.read_text())
        raise HTTPException(409, f"이미 발행했거나 발행 여부가 불확실한 글이에요: {info.get('url') or info.get('note')}. "
                                 "블로그에서 확인한 뒤 다시 발행하려면 이 파일을 지워 주세요: " + str(marker))
    draft = _to_paths(cid, body.draft)
    if body.publish:
        from . import db
        campaign = await asyncio.to_thread(_db_call, db.get_row, "campaigns", cid)
        # 요청자가 보낸 검사 결과 대신 저장된 최신 가이드를 사용한다.
        mission = {**(campaign.get("mission") or {}),
                   "keywords": campaign.get("keywords") or [], "disclosure_required": True}
        result = validate(draft, mission)
        if not result["passed"]:
            failed = [c["label"] + ": " + c["detail"] for c in result["checks"] if not c["ok"]]
            raise HTTPException(422, "발행 전 미션 검사를 통과하지 못했어요. " + "; ".join(failed))

    async def work(log):
        from .naver_publisher import run
        async with BROWSER_LOCK:
            res = await run(draft, publish=body.publish, log_sink=log,
                            shot_dir=_campaign_dir(cid) / "logs")
        if body.publish and (res.published or res.publish_clicked):
            marker.parent.mkdir(parents=True, exist_ok=True)
            marker.write_text(json.dumps({"url": res.url, "at": time.time(),
                                          "note": None if res.published else "발행 버튼 클릭 후 확인 실패"}))
        if not res.ok:
            if res.publish_clicked:
                raise RuntimeError("발행 버튼은 눌렸지만 완료를 확인하지 못했어요. 중복 발행을 막기 위해 다시 시도하지 말고 "
                                   f"블로그에서 직접 확인해 주세요. ({res.error})")
            raise RuntimeError(res.error or "발행 실패")
        return {"published": res.published, "url": res.url}

    return {"job": _start_job("publish", work, {"cid": cid})}


# ---------- DB (로그인 없이: 서버가 비밀 키로 접근) ----------
def _db_call(fn, *args):
    from . import db
    try:
        return fn(*args)
    except db.DBError as e:
        raise HTTPException(404 if str(e) == "없음" else 400, str(e))


@app.get("/api/db/{table}", dependencies=[Depends(require_token)])
def db_list(table: str):
    from . import db
    return _db_call(db.list_rows, table)


@app.get("/api/db/{table}/{row_id}", dependencies=[Depends(require_token)])
def db_get(table: str, row_id: str):
    from . import db
    return _db_call(db.get_row, table, row_id)


@app.post("/api/db/{table}", dependencies=[Depends(require_token)])
def db_create(table: str, data: dict):
    from . import db
    return _db_call(db.create_row, table, data)


@app.patch("/api/db/{table}/{row_id}", dependencies=[Depends(require_token)])
def db_update(table: str, row_id: str, data: dict):
    from . import db
    return _db_call(db.update_row, table, row_id, data)


@app.delete("/api/db/{table}/{row_id}", dependencies=[Depends(require_token)])
def db_delete(table: str, row_id: str):
    from . import db
    _db_call(db.delete_row, table, row_id)
    return {"ok": True}
