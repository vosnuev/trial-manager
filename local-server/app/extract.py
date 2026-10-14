"""체험단 페이지·네이버 플레이스 텍스트 → 구조화된 정보 (Claude)."""
import json

from .llm import ask_json

CAMPAIGN_SCHEMA = {
    "name": "가게/캠페인 이름 (플랫폼 접두어 [서울/강서구] 등 제거)",
    "platform": "리뷰노트 | 디너의여왕 | 강남맛집 | 기타",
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
        "min_photos": "숫자 또는 null", "min_chars": "숫자 또는 null",
        "map_required": "bool", "video_required": "bool (동영상 or GIF 포함)",
        "disclosure_required": "bool", "guide_notes": "그 밖의 미션·주의사항 요약 (5줄 이내)",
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
  "parking": true/false/null, "wifi": true/false/null, "reservation": true/false/null,
  "group": true/false/null, "takeout": true/false/null, "menu": ["대표 메뉴 - 가격"],
  "summary": "블로그 글에 쓸 가게 정보 요약 (5줄 이내)"}}
--- 페이지 텍스트 ---
{page_text[:12000]}"""
    return ask_json(prompt)
