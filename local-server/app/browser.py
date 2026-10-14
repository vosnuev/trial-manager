"""로그인 세션이 저장된 브라우저 프로필로 페이지를 읽는다.

같은 프로필은 한 번에 브라우저 하나만 쓸 수 있으므로 BROWSER_LOCK으로 직렬화한다.
"""
import asyncio
import re
from urllib.parse import quote, urlparse

from playwright.async_api import async_playwright

from .config import PROFILE_DIR

BROWSER_LOCK = asyncio.Lock()
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36")
LOGIN_HINTS = ("nidlogin", "/login", "/sns/login")


class LoginRequired(RuntimeError):
    pass


async def fetch_page(url: str) -> dict:
    async with BROWSER_LOCK, async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context(
            str(PROFILE_DIR), channel="chrome", headless=True, locale="ko-KR",
            user_agent=UA, viewport={"width": 1280, "height": 900})
        try:
            page = await ctx.new_page()
            await page.goto(url, wait_until="networkidle", timeout=60000)
            await page.wait_for_timeout(1500)
            if any(h in page.url for h in LOGIN_HINTS):
                raise LoginRequired(f"로그인이 필요합니다: {page.url}")
            # 네이버 지도/블로그는 본문이 iframe 안에 있다
            texts = [await page.inner_text("body")]
            for fr in page.frames[1:]:
                if fr.name in ("entryIframe", "mainFrame", "searchIframe"):
                    try:
                        texts.append(await fr.inner_text("body"))
                    except Exception:
                        pass
            images = await page.eval_on_selector_all(
                "img", "els => [...new Set(els.map(e => e.currentSrc || e.src).filter(Boolean))]")
            return {"final_url": page.url, "title": await page.title(),
                    "text": "\n".join(texts), "images": images}
        finally:
            await ctx.close()


PLACE_ID_RE = re.compile(r"place\.naver\.com/[a-z]+/(\d{5,})")
NAVER_MAP_HOSTS = ("naver.me", "map.naver.com", "m.map.naver.com", "place.naver.com", "m.place.naver.com",
                   "pcmap.place.naver.com")


def is_naver_map_url(url: str) -> bool:
    host = urlparse(url).netloc.lower()
    return any(host == h or host.endswith("." + h) for h in NAVER_MAP_HOSTS)


def place_id_from(url: str) -> str | None:
    m = PLACE_ID_RE.search(url) or re.search(r"/place/(\d{5,})", url)
    return m.group(1) if m else None


async def find_place(query: str) -> str | None:
    """가게 이름으로 네이버 지도(모바일)에서 검색해 첫 번째 결과의 플레이스 id를 돌려준다."""
    async with BROWSER_LOCK, async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context(
            str(PROFILE_DIR), channel="chrome", headless=True, locale="ko-KR", user_agent=UA)
        try:
            page = await ctx.new_page()
            await page.goto("https://m.map.naver.com/search2/search.naver?query=" + quote(query),
                            wait_until="networkidle", timeout=60000)
            hrefs = await page.eval_on_selector_all("a[href*='place.naver.com']", "els => els.map(e => e.href)")
            for h in hrefs:
                pid = place_id_from(h)
                if pid:
                    return pid
            return None
        finally:
            await ctx.close()
