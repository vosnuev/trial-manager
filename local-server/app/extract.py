"""체험단 페이지·네이버 플레이스 텍스트 → 구조화된 정보 (Claude)."""
import json
import re
from urllib.parse import urlparse

from .llm import ask_json

CAMPAIGN_SCHEMA = {
    "name": "가게/캠페인 이름 (플랫폼 접두어 [서울/강서구] 등 제거)",
    "platform": "리뷰노트 | 디너의여왕 | 포포몬 | 레뷰 | 강남맛집 | 기타",
    "channel": "blog | reels | instagram | youtube | clip (리뷰를 올릴 채널)",
    "category": "음식 | 카페 | 뷰티 | 여가 | 숙박 | 생활 | 기타",
    "provided_service": "제공 서비스/물품",
    "visit_address": "방문 주소",
    "contact": "업체 연락처",
    "available_days": ["일", "월", "화", "수", "목", "금", "토 중 가능한 요일"],
    "available_time_start": "HH:mm 또는 null",
    "available_time_end": "HH:mm 또는 null",
    "same_day_reservation": "true/false",
    "visit_deadline": "YYYY-MM-DD (체험 기간 끝) 또는 null",
    "review_deadline": "YYYY-MM-DD (리뷰 마감) 또는 null",
    "keywords": ["필수 키워드"],
    "mission": {
        "point_reward": "포인트(네이버페이 포인트 등)로 보상을 주면 금액(원, 숫자만), 아니면 null",
        "min_photos": "숫자 또는 null", "min_chars": "숫자 또는 null",
        "map_required": "bool", "video_required": "bool (동영상 or GIF 포함)",
        "disclosure_required": "bool", "guide_notes": "그 밖의 미션·주의사항 요약 (5줄 이내)",
        "keyword_title_min": "제목에 키워드 최소 횟수 (명시 없으면 null)",
        "keyword_body_min": "본문에 키워드 최소 횟수 (명시 없으면 null)",
        "required_hashtags": ["본문에 넣어야 하는 해시태그 (# 없이)"],
        "must_include": ["본문에 반드시 넣어야 하는 내용 (예: 주차 53대 2시간 무료)"],
        "map_position": "top | bottom | null",
        "receipt_review": "영수증 리뷰도 해야 하면 true",
    },
    "disclosure_text": "페이지에 공정위 문구 텍스트가 있으면 그대로, 없으면 null",
}


def extract_campaign(page_text: str, url: str, today: str) -> dict:
    prompt = f"""아래는 체험단 사이트 페이지 텍스트다. 오늘은 {today}다.
연도가 없는 날짜는 오늘 기준으로 가장 가까운 미래/현재 연도로 정한다.
아래 스키마의 JSON만 출력하라. 페이지에 없는 값은 null. 지어내지 마라.

스키마: {json.dumps(CAMPAIGN_SCHEMA, ensure_ascii=False)}

URL: {url}
--- 페이지 텍스트 ---
{page_text[:12000]}"""
    return ask_json(prompt)


def summarize_place(page_text: str) -> dict:
    prompt = f"""아래는 네이버 지도 가게 페이지 텍스트다. JSON만 출력하라. 없는 값은 null, 지어내지 마라.
{{"name": "", "address": "", "phone": "", "hours": "영업시간 요약", "holiday": "정기휴무",
  "station_exit": "가장 가까운 역과 출구 번호 (예: '강남역 3번 출구'). 페이지에 안 나와 있으면 null",
  "parking": true/false/null, "wifi": true/false/null, "reservation": true/false/null,
  "group": true/false/null, "takeout": true/false/null, "delivery": true/false/null,
  "kids": true/false/null, "wheelchair": true/false/null,
  "menu": ["대표 메뉴 - 가격"],
  "summary": "블로그 글에 쓸 가게 정보 요약 (5줄 이내)"}}
편의시설(parking/wifi/reservation/group/takeout/delivery/kids/wheelchair)은 "편의·서비스" 같은
항목에 명시적으로 적혀 있을 때만 true, "해당 없음"이거나 안 적혀 있으면 null로 둬라 (지어내지 마라).
--- 페이지 텍스트 ---
{page_text[:12000]}"""
    return ask_json(prompt)


SKIP_HOSTS = ("place.naver.com", "map.naver.com", "booking.naver.com", "smartplace.naver.com", "nid.naver.com",
              "search.naver.com", "pay.naver.com", "talk.naver.com", "naver.me", "pstatic.net", "navercorp.com",
              "help.naver.com", "policy.naver.com", "m.naver.com", "www.naver.com")
LINK_LABELS = (("instagram.com", "인스타그램"), ("blog.naver.com", "블로그"), ("youtube.com", "유튜브"),
               ("facebook.com", "페이스북"))


def store_links(page_text: str, links: list[str]) -> list[dict]:
    """네이버 플레이스에서 '가게 자신의' 인스타그램·홈페이지 링크만 고른다.

    플레이스 페이지에는 다른 사람의 블로그 리뷰 링크도 섞여 있으므로,
    - '홈페이지' 항목 바로 뒤에 적힌 주소들
    - 인스타그램 프로필 주소(instagram.com/계정)
    만 인정한다.
    """
    found: list[str] = []
    m = re.search(r"홈페이지\s*\|?\s*((?:https?://\S+\s*\|?\s*){1,3})", page_text)
    if m:
        for u in re.findall(r"https?://[^\s|]+", m.group(1)):
            if u not in found:
                found.append(u)
    for u in links:
        p = urlparse(u)
        if p.netloc.lower().endswith("instagram.com") and re.fullmatch(r"/[\w.]+/?", p.path or "") and u not in found:
            found.append(u)
    out = []
    for u in found[:8]:
        host = urlparse(u).netloc.lower()
        if any(host == h or host.endswith("." + h) for h in SKIP_HOSTS):
            continue
        label = next((lab for key, lab in LINK_LABELS if key in u), "홈페이지")
        out.append({"label": label, "url": u})
    return out


def normalize_channel(llm_value: str | None, title: str = "") -> str:
    """리뷰 채널을 blog / reels / clip / etc 로 맞춘다. 제목의 [릴스]·[클립] 표시를 가장 믿는다."""
    t = title or ""
    if "릴스" in t or "reels" in t.lower():
        return "reels"
    if "클립" in t:
        return "clip"
    v = (llm_value or "blog").lower()
    if v in ("reels", "instagram", "insta"):
        return "reels"
    if v in ("clip", "naver_clip"):
        return "clip"
    if v == "blog":
        return "blog"
    return "etc"
