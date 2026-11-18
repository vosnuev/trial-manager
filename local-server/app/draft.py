"""블로그 초안 만들기.

1) generate_writing: Claude에게 글(제목·정보 줄·섹션별 문단·해시태그)을 쓰게 한다.
2) assemble_draft: 그 글과 사진을 템플릿 순서대로 엮어 naver_publisher용 draft를 만든다.

템플릿 순서는 사용자의 실제 글(와이오 브로우)을 분석한 결과다.
[외관 사진] → 훅/소개 → 방문 이유 → 내부 → 메뉴·상담 → 체험 과정 → 결과 → 동영상 → 기타 → 마무리 → 지도 링크 → 해시태그
"""
from __future__ import annotations

import json

from .llm import ask_json

SECTION_ORDER = ["exterior", "intro", "reason", "interior", "detail", "process", "result", "etc", "closing"]
SECTION_LABEL = {
    "cover": "커버(대표)", "exterior": "외관", "intro": "소개", "reason": "방문 이유",
    "interior": "내부", "detail": "메뉴·상담", "process": "체험 과정", "result": "결과",
    "etc": "기타", "closing": "마무리",
}
COLLAGE_SECTIONS = {"exterior", "result"}


def _norm_tag(t: str) -> str:
    return t.strip().lstrip("#").replace(" ", "")


def assemble_draft(campaign: dict, media: list[dict], writing: dict, include_video: bool = False) -> dict:
    images: dict[str, list[str]] = {}
    videos: list[str] = []
    cover = None
    gifs: set[str] = set()
    for m in media:
        sec = m.get("section") or "etc"
        if m.get("kind") == "video":
            # 영상 원본은 올리지 않는다. 짝인 GIF(kind=gif)가 본문에 들어간다
            if include_video:
                videos.append(m["path"])
            continue
        if m.get("kind") == "gif":
            gifs.add(m["path"])
        if sec == "cover" and m.get("kind") != "gif":
            cover = cover or m["path"]
            continue
        if sec not in SECTION_ORDER:
            sec = "etc"
        images.setdefault(sec, []).append(m["path"])

    if not cover:
        for sec in SECTION_ORDER:
            stills = [f for f in images.get(sec, []) if f not in gifs]  # 움짤은 커버로 쓰지 않는다
            if stills:
                cover = stills[0]
                images[sec].remove(cover)  # 같은 사진이 커버·본문에 두 번 들어가지 않게
                break

    texts = writing.get("sections") or {}
    blocks: list[dict] = []
    # 가게 인스타그램·홈페이지 링크는 본문 맨 앞(지도·정보 줄 바로 아래)에
    for url in campaign.get("extra_links") or []:
        blocks.append({"type": "oglink", "url": url})
    for sec in SECTION_ORDER:
        files = images.get(sec) or []
        stills = [f for f in files if f not in gifs]
        if stills:
            layout = "collage" if sec in COLLAGE_SECTIONS and len(stills) > 1 else "single"
            blocks.append({"type": "image", "files": stills, "layout": layout})
        for g in (f for f in files if f in gifs):  # 움짤은 콜라주에 섞지 않고 한 장씩
            blocks.append({"type": "image", "files": [g], "layout": "single"})
        text = (texts.get(sec) or "").strip()
        if text:
            blocks.append({"type": "text", "text": text})
        if sec == "result":
            for v in videos:
                blocks.append({"type": "video", "file": v, "title": campaign.get("name", "")[:40]})

    tags: list[str] = []
    for t in list(campaign.get("required_hashtags") or []) + list(writing.get("hashtags") or []):
        t = _norm_tag(t)
        if t and t not in tags:  # 체험단 필수 해시태그가 먼저, 중복 없이
            tags.append(t)
    if campaign.get("naver_place_url"):
        blocks.append({"type": "oglink", "url": campaign["naver_place_url"]})
    if tags:
        blocks.append({"type": "text", "text": " ".join(f"#{t}" for t in tags)})

    return {
        "title": writing.get("title", ""),
        "title_alt": writing.get("title_alt"),
        "cover_image": cover,
        "place_query": campaign.get("place_query") or campaign.get("name"),
        "info_line": writing.get("info_line"),
        "disclosure": campaign.get("disclosure") or {},
        "category": campaign.get("blog_category"),
        "tags": tags,
        "blocks": blocks,
        "use_template": True,
    }


STYLE_GUIDE = """\
[블로그 주인 말투 — 반드시 따라 하기]
- 친근한 존댓말: "~요", "~답니다", "~더라고요", 가끔 "ㅎㅎㅎ", "~", "!!"
- 첫 문단은 훅: "평소 ~하신 분들이라면 주목해 주세요!" 같은 공감 문장
- 소개 문장: "오늘은 {키워드} 잘하는 곳으로 입소문 난 {가게}에 다녀온 후기를 전해드릴게요~"
- 문단은 2~4문장, 짧게 끊어 읽기 쉽게. 줄바꿈은 \\n
- 마무리: 키워드를 자연스럽게 반복하며 "진심으로 추천합니당" 같은 추천
- 과장 광고 문구, 확인 안 된 사실(가격·시간 등)은 쓰지 않는다. 사용자가 쓴 느낀 점을 중심으로 살을 붙인다.
- 정보 줄 형식 — 표처럼 보이도록 "라벨 : 값" 한 줄에 하나씩, 있는 항목만 (지어내지 않는다):
  📍 주소 : (가게 정보에 주소가 있을 때만)
  🚇 역/출구 : (예: 강남역 3번 출구)
  ⏰ 영업시간 : 10:00 ~ 20:00
  📴 정기휴무 : 매주 일요일
  편의시설은 마지막 한 줄에 모아서: 🅿️주차 🛜와이파이 ✅예약 👨‍👩‍👧단체 🍱포장 🚚배달 ♿휠체어 👶유아 (있는 것만 이모지+단어로 나열)
"""


def build_prompt(campaign: dict, mission: dict, place_info: str, impressions: str,
                 photo_counts: dict[str, int]) -> str:
    return f"""너는 네이버 블로그 체험단 리뷰 작가다. 아래 재료로 블로그 글을 JSON으로만 써라.
목표: 네이버 검색 노출 + 홈판 클릭 + 체류시간(애드포스트 조회수).

{STYLE_GUIDE}

[체험단 정보]
{json.dumps(campaign, ensure_ascii=False)}

[미션 — 반드시 지키기]
- 필수 키워드: {", ".join(mission.get("keywords") or [])} (각각 본문 문장 속에 {max(int(mission.get("keyword_body_min") or 2), 2)}회 이상 자연스럽게, 상단·중단·하단에 고르게)
- 제목에 필수 키워드 중 1개 이상 포함
- 필수 해시태그(그대로 hashtags에 포함): {", ".join(mission.get("required_hashtags") or []) or "없음"}
- 본문에 꼭 들어가야 할 내용: {"; ".join(mission.get("must_include") or []) or "없음"}
- 본문 글자 수: 공백 제외 {max(mission.get("min_chars") or 0, 1500)}자 이상
- 기타 가이드: {mission.get("guide_notes") or "없음"}

[가게 정보 (네이버 지도)]
{place_info or "없음"}

[사용자가 직접 쓴 느낀 점 — 글의 핵심, 내용을 바꾸거나 지어내지 말 것]
{impressions or "없음"}

[섹션별 사진 장수 — 사진이 있는 섹션은 그 사진을 설명하는 문단을 써라]
{json.dumps({SECTION_LABEL.get(k, k): v for k, v in photo_counts.items()}, ensure_ascii=False)}

[출력 JSON 형식]
{{
  "title": "검색형 제목: 키워드 앞쪽 + 궁금증 한마디 (40자 이내)",
  "title_alt": "홈판형 제목: 감정·호기심 중심 (40자 이내)",
  "info_line": "정보 줄 (가게 정보에 있는 항목만)",
  "sections": {{
    "intro": "훅 + 소개", "reason": "방문 이유", "interior": "내부 분위기",
    "detail": "메뉴/상담", "process": "체험 과정", "result": "결과·느낀 점",
    "etc": "", "closing": "마무리 추천"
  }},
  "hashtags": ["키워드 포함 6~8개"]
}}
재료가 없는 섹션은 빈 문자열로 둬라."""


def generate_writing(campaign: dict, mission: dict, place_info: str, impressions: str,
                     media: list[dict]) -> dict:
    counts: dict[str, int] = {}
    for m in media:
        counts[m.get("section") or "etc"] = counts.get(m.get("section") or "etc", 0) + 1
    return ask_json(build_prompt(campaign, mission, place_info, impressions, counts))
