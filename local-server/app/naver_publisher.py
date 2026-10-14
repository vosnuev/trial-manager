"""네이버 블로그 스마트에디터 ONE 자동 입력기.

draft(블록 목록)를 받아 에디터에 순서대로 입력한다.
- publish=False: 입력까지만 하고 '저장'(임시저장)을 누른다.
- publish=True: '발행'까지 누르고 발행된 글 URL을 돌려준다.

블록 형식 (draft.py와 공유):
  {"type": "text", "text": "...", "bold": False}
  {"type": "image", "files": ["/abs/a.jpg", ...], "layout": "single" | "collage" | "slide"}
  {"type": "video", "file": "/abs/v.mp4", "title": "..."}
  {"type": "map", "query": "가게 이름"}
  {"type": "oglink", "url": "https://..."}
"""
from __future__ import annotations

import asyncio
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

from playwright.async_api import Frame, Page, async_playwright

from .config import PROFILE_DIR, BLOG_ID

WRITE_URL = "https://blog.naver.com/{blog_id}?Redirect=Write&"
LAYOUT_LABEL = {"single": "개별사진", "collage": "콜라주", "slide": "슬라이드"}
TYPE_DELAY_MS = 8  # 사람 속도에 가깝게, 너무 느리진 않게


@dataclass
class PublishResult:
    ok: bool
    published: bool = False
    url: str | None = None
    error: str | None = None
    log: list[str] = field(default_factory=list)
    screenshot: str | None = None
    publish_clicked: bool = False  # 최종 '발행'을 누른 뒤에는 결과가 불확실해도 재시도하면 안 된다


class Publisher:
    def __init__(self, page: Page, frame: Frame, log: Callable[[str], None],
                 on_publish_click: Callable[[], None] = lambda: None):
        self.page = page
        self.fr = frame
        self.log = log
        self.on_publish_click = on_publish_click

    # ---------- 공통 ----------
    async def close_popups(self):
        """복원 안내, 도움말 등 떠 있는 팝업을 닫는다 (복원은 '취소' = 새 글)."""
        for sel in [".se-popup-alert-confirm .se-popup-button-cancel",
                    ".se-popup .se-popup-button-cancel",
                    ".se-help-panel-close-button",
                    "button.se-popup-close-button"]:
            loc = self.fr.locator(sel)
            for i in range(await loc.count()):
                try:
                    if await loc.nth(i).is_visible():
                        await loc.nth(i).click(timeout=2000)
                        self.log(f"팝업 닫음: {sel}")
                        await self.page.wait_for_timeout(500)
                except Exception:
                    pass

    async def focus_end(self):
        """본문 맨 끝 문단으로 커서를 옮긴다. 마지막이 텍스트가 아니면 Enter로 새 문단."""
        last = self.fr.locator(".se-component:not(.se-documentTitle)").last
        cls = await last.get_attribute("class") or ""
        if "se-text" in cls:
            # 선택 영역 오버레이가 클릭을 가로채므로 force 클릭
            await last.locator(".se-text-paragraph").last.click(force=True)
            await self.page.keyboard.press("End")
        else:
            await last.click(force=True)
            await self.page.keyboard.press("ArrowDown")
            await self.page.keyboard.press("Enter")

    async def type_text(self, text: str):
        lines = text.split("\n")
        for i, line in enumerate(lines):
            if line:
                await self.page.keyboard.type(line, delay=TYPE_DELAY_MS)
            if i < len(lines) - 1:
                await self.page.keyboard.press("Enter")

    # ---------- 내 템플릿 ----------
    async def apply_template(self, name: str | None):
        """'내 템플릿'을 불러온다. name이 없으면 첫 번째 템플릿."""
        await self.fr.click("button.se-template-toolbar-button")
        await self.fr.get_by_text("내 템플릿", exact=True).first.click()
        items = self.fr.locator(".se-doc-template-item")
        await items.first.wait_for(state="visible", timeout=15000)
        target = items.filter(has_text=name).first if name else items.first
        await target.click()
        await self.page.wait_for_timeout(1500)
        ok = self.fr.locator(".se-popup button", has_text="확인")
        if await ok.count() and await ok.first.is_visible():
            await ok.first.click()
        await self.fr.locator(".se-placesMap, .se-component.se-text").first.wait_for(timeout=15000)
        # 템플릿 패널 닫기 (본문을 가리지 않게)
        await self.fr.click("button.se-template-toolbar-button")
        self.log("내 템플릿 적용")

    async def replace_text_in(self, component, text: str):
        """컴포넌트 안의 문단 전체를 선택해 새 텍스트로 바꾼다 (서식 유지)."""
        paras = component.locator(".se-text-paragraph")
        await paras.last.click()
        await self.page.keyboard.press("End")
        await paras.first.click(modifiers=["Shift"], position={"x": 1, "y": 5})
        await self.page.keyboard.press("Shift+Home")
        await self.type_text(text)

    async def cover(self, file: str):
        """제목 커버 사진을 교체한다 (제목 영역 선택 → '교체')."""
        await self.fr.locator(".se-documentTitle").click(position={"x": 40, "y": 40})
        async with self.page.expect_file_chooser() as fc:
            await self.fr.locator("button", has_text="교체").first.click()
        await (await fc.value).set_files(str(Path(file)))
        await self._wait_uploads(1)
        self.log("커버 사진 교체")

    async def replace_map(self, query: str):
        await self.fr.locator(".se-placesMap").first.click()
        await self.page.wait_for_timeout(500)
        await self.fr.locator("button.se-map-edit-toolbar-button:visible").first.click()
        pop = self.fr.locator(".se-popup:visible").last
        await pop.wait_for(state="visible", timeout=15000)
        delete = pop.locator(".se-place-attached-delete-button")
        if await delete.count():
            await delete.first.click()
        await self._search_place(pop, query)

    async def _search_place(self, pop, query: str):
        await pop.locator("input.react-autosuggest__input").fill(query)
        await pop.locator(".se-place-search-button").click()
        item = pop.locator(".se-place-map-search-result-item").first
        await item.wait_for(state="visible", timeout=15000)
        await item.hover()
        add = item.locator("button")
        await (add.first if await add.count() else item).click()
        await pop.locator("button.se-popup-button-confirm").click()
        await self.page.wait_for_timeout(1500)
        self.log(f"장소: {query}")

    async def disclosure_top(self, image: str | None, text: str | None):
        """공정위 배너/문구를 제목 바로 아래(지도보다 위)에 넣는다."""
        await self.fr.locator(".se-title-text .se-text-paragraph").last.click(force=True)
        await self.page.keyboard.press("End")
        await self.page.keyboard.press("Enter")  # 제목 아래에 빈 문단 생성
        await self.page.wait_for_timeout(500)
        if image:
            async with self.page.expect_file_chooser() as fc:
                await self.fr.click("button.se-image-toolbar-button")
            await (await fc.value).set_files(str(Path(image)))
            await self._wait_uploads(1)
        if text:
            body = self.fr.locator(".se-component:not(.se-documentTitle)")
            idx = 1 if image else 0  # 배너 이미지 바로 아래의 빈 문단
            target = body.nth(idx)
            await target.locator(".se-text-paragraph").first.click(force=True)
            await self.type_text(text)
            # 입력이 의도한 칸(지도 위 문단)에 들어갔는지 확인 — 어긋나면 발행 전에 멈춘다
            if text.split("\n")[0][:10] not in (await target.inner_text()):
                raise RuntimeError("공정위 문구가 맨 위 문단에 들어가지 않았습니다 (에디터 구조 변경?)")
        self.log("공정위 표시 (맨 위)")

    # ---------- 블록 ----------
    async def title(self, title: str):
        t = self.fr.locator(".se-title-text")
        if (await t.inner_text()).strip():
            await t.locator(".se-text-paragraph").first.click(click_count=3)
        else:
            await t.click()
        await self.page.keyboard.type(title, delay=TYPE_DELAY_MS)
        self.log("제목 입력")

    async def text(self, block: dict):
        await self.focus_end()
        if block.get("bold"):
            await self.page.keyboard.press("Meta+b")
        await self.type_text(block["text"])
        if block.get("bold"):
            await self.page.keyboard.press("Meta+b")
        await self.page.keyboard.press("Enter")

    async def image(self, block: dict):
        files = [str(Path(f)) for f in block["files"]]
        await self.focus_end()
        async with self.page.expect_file_chooser() as fc:
            await self.fr.click("button.se-image-toolbar-button")
        await (await fc.value).set_files(files)
        if len(files) > 1:
            label = LAYOUT_LABEL.get(block.get("layout", "single"), "개별사진")
            popup = self.fr.locator(".se-popup-image-type")
            await popup.wait_for(state="visible", timeout=15000)
            await popup.get_by_text(label, exact=True).click()
        await self._wait_uploads(len(files))
        self.log(f"사진 {len(files)}장 ({block.get('layout', 'single')})")

    async def _wait_uploads(self, n: int, timeout_s: int = 120):
        await self.page.wait_for_timeout(1500)
        for _ in range(timeout_s):
            # 본문 컴포넌트 안에서 '보이는' 로딩 표시만 센다 (툴바 등의 progress 클래스 오탐 방지)
            loading = await self.fr.evaluate("""() => [...document.querySelectorAll(
                '.se-component [class*="loading"], .se-component [class*="progress"], .se-component [class*="uploading"]')]
                .filter(e => e.offsetParent && e.getBoundingClientRect().height > 0).length""")
            if loading == 0:
                await self.page.wait_for_timeout(800)
                return
            await self.page.wait_for_timeout(1000)
        raise TimeoutError(f"사진 {n}장 업로드가 {timeout_s}초 안에 끝나지 않음")

    async def map(self, block: dict):
        await self.focus_end()
        await self.fr.click("button.se-map-toolbar-button")
        pop = self.fr.locator(".se-popup:visible").last
        await pop.wait_for(state="visible", timeout=15000)
        await self._search_place(pop, block["query"])

    async def oglink(self, block: dict):
        await self.focus_end()
        await self.fr.click("button.se-oglink-toolbar-button")
        inp = self.fr.locator("input.se-popup-oglink-input:visible")
        await inp.wait_for(timeout=15000)
        await inp.fill(block["url"])
        await self.page.keyboard.press("Enter")
        # 미리보기가 만들어질 때까지 기다린 뒤 확인
        await self.page.wait_for_timeout(2500)
        confirm = self.fr.locator("button.se-popup-button-confirm:visible")
        for _ in range(20):
            if await confirm.count() and await confirm.first.is_enabled():
                break
            await self.page.wait_for_timeout(500)
        else:
            # 미리보기를 못 불러오면 팝업을 닫고 주소를 글자로 넣는다
            await self.fr.locator("button.se-popup-close-button:visible").first.click()
            await self.focus_end()
            await self.type_text(block["url"])
            await self.page.keyboard.press("Enter")
            self.log(f"링크 카드 실패 → 텍스트로 입력: {block['url']}")
            return
        await confirm.first.click()
        await self.page.wait_for_timeout(1000)
        self.log(f"링크 카드: {block['url']}")

    async def video(self, block: dict):
        await self.focus_end()
        await self.fr.click("button.se-video-toolbar-button")
        add = self.fr.locator("button.nvu_local:visible, button.nvu_btn_local:visible").first
        await add.wait_for(timeout=15000)
        async with self.page.expect_file_chooser() as fc:
            await add.click()
        await (await fc.value).set_files(str(Path(block["file"])))
        state = self.fr.locator("em.nvu_state:visible")
        for _ in range(600):  # 업로드 최대 10분
            if await state.count() and "완료" in (await state.first.inner_text()):
                break
            await self.page.wait_for_timeout(1000)
        else:
            raise TimeoutError("동영상 업로드가 10분 안에 끝나지 않음")
        title = (block.get("title") or Path(block["file"]).stem)[:40]
        await self.fr.locator("input.nvu_inp:visible").first.fill(title)
        await self.fr.locator("button.nvu_btn_submit:visible").first.click()
        await self.fr.locator(".se-component.se-video").last.wait_for(timeout=60000)
        await self.page.wait_for_timeout(1000)
        self.log(f"동영상: {Path(block['file']).name}")

    # ---------- 마무리 ----------
    async def save_draft(self):
        await self.fr.locator("button[class*='save_btn']").click()
        await self.page.wait_for_timeout(2000)
        self.log("임시저장")

    async def publish(self, tags: list[str], category: str | None) -> str | None:
        await self.fr.locator("button[class*='publish_btn']").first.click()
        confirm = self.fr.locator("button[class*='confirm_btn']:visible")
        await confirm.first.wait_for(timeout=15000)
        if category:
            await self.fr.locator("button[class*='selectbox_button']:visible").first.click()
            opt = self.fr.locator("[class*='option_list_layer']:visible").get_by_text(category, exact=True)
            if await opt.count():
                await opt.first.click()
                self.log(f"카테고리: {category}")
            else:
                await self.fr.locator("button[class*='selectbox_button']:visible").first.click()
                self.log(f"카테고리 '{category}'를 못 찾아 기본값 유지")
        if tags:
            tag_inp = self.fr.locator("input[placeholder*='태그']:visible").first
            await tag_inp.click()
            for t in tags[:30]:
                await self.page.keyboard.type(t.lstrip("#"), delay=TYPE_DELAY_MS)
                await self.page.keyboard.press("Enter")
            self.log(f"태그 {len(tags[:30])}개")
        self.on_publish_click()
        await confirm.first.click()
        await self.page.wait_for_url(re.compile(r"blog\.naver\.com/[^/?]+/\d+|logNo=\d+"), timeout=60000)
        self.log("발행 완료")
        return self.page.url


async def run(draft: dict, publish: bool, log_sink: Callable[[str], None] | None = None,
              shot_dir: Path | None = None, headless: bool = False) -> PublishResult:
    res = PublishResult(ok=False)

    def log(msg: str):
        res.log.append(msg)
        if log_sink:
            log_sink(msg)

    handlers = {"text": "text", "image": "image", "map": "map", "oglink": "oglink", "video": "video"}
    async with async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context(
            str(PROFILE_DIR), channel="chrome", headless=headless, locale="ko-KR",
            viewport={"width": 1400, "height": 950})
        page = ctx.pages[0] if ctx.pages else await ctx.new_page()
        page.on("dialog", lambda d: asyncio.ensure_future(d.dismiss()))
        try:
            await page.goto(WRITE_URL.format(blog_id=BLOG_ID), wait_until="domcontentloaded")
            if "nidlogin" in page.url:
                raise RuntimeError("네이버 로그인이 풀렸습니다. 로그인 창에서 다시 로그인해 주세요.")
            frame = None
            for _ in range(40):
                frame = page.frame(name="mainFrame")
                if frame and await frame.locator(".se-title-text").count():
                    break
                await page.wait_for_timeout(500)
            if not frame:
                raise RuntimeError("에디터를 찾지 못했습니다")
            await page.wait_for_timeout(1500)
            pub = Publisher(page, frame, log, on_publish_click=lambda: setattr(res, "publish_clicked", True))
            await pub.close_popups()
            if draft.get("use_template", True):
                # 내 템플릿: [커버 제목] → [지도] → [정보 줄] 을 이번 가게로 바꾼다
                await pub.apply_template(draft.get("template_name"))
                await pub.title(draft["title"])
                if draft.get("cover_image"):
                    await pub.cover(draft["cover_image"])
                if draft.get("place_query"):
                    await pub.replace_map(draft["place_query"])
                if draft.get("info_line"):
                    info = frame.locator(".se-component.se-text:not(.se-documentTitle)").first
                    await pub.replace_text_in(info, draft["info_line"])
                    first_line = draft["info_line"].split("\n")[0].strip()[:8]
                    if first_line and first_line not in (await info.inner_text()):
                        raise RuntimeError("정보 줄이 템플릿의 정보 칸에 들어가지 않았습니다 (템플릿 변경?)")
                    pub.log("정보 줄 입력")
                disc = draft.get("disclosure") or {}
                if disc.get("image") or disc.get("text"):
                    await pub.disclosure_top(disc.get("image"), disc.get("text"))
            else:
                await pub.title(draft["title"])
            for block in draft["blocks"]:
                name = handlers.get(block["type"])
                if not name:
                    raise ValueError(f"알 수 없는 블록: {block['type']}")
                await pub.close_popups()
                await getattr(pub, name)(block)
            if publish:
                res.url = await pub.publish(draft.get("tags", []), draft.get("category"))
                res.published = True
            else:
                await pub.save_draft()
            res.ok = True
        except Exception as e:  # 실패 지점 화면을 남긴다
            res.error = f"{type(e).__name__}: {e}"
            if shot_dir:
                try:  # 스크린샷 실패가 원래 오류를 가리지 않게
                    shot_dir.mkdir(parents=True, exist_ok=True)
                    path = shot_dir / "publish_error.png"
                    await page.screenshot(path=str(path))
                    res.screenshot = str(path)
                except Exception:
                    pass
        finally:
            await ctx.close()
    return res
