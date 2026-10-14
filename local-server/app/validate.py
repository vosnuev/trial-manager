"""체험단 미션(가이드) 검사기.

draft(naver_publisher와 같은 형식)가 체험단 미션을 지키는지 항목별로 확인한다.
- 키워드: 본문 문장에 쓰였는지 본다. 제목·해시태그만으로는 인정하지 않는다.
- 사진: 커버 + 본문 사진을 고유 파일 기준으로 센다. 공정위 배너는 세지 않는다.
- 글자 수: 본문 텍스트의 공백 제외 글자 수. 해시태그 줄은 뺀다.
"""
import re

HASHTAG = re.compile(r"#\S+")


def _body_texts(draft: dict) -> list[str]:
    return [b.get("text", "") for b in draft.get("blocks", []) if b.get("type") == "text"]


def _prose(text: str) -> str:
    """해시태그를 뺀 문장 부분."""
    return HASHTAG.sub("", text)


def validate(draft: dict, mission: dict) -> dict:
    checks = []
    blocks = draft.get("blocks", [])
    prose = " ".join(_prose(t) for t in _body_texts(draft))
    title = draft.get("title") or ""

    keywords = mission.get("keywords") or []
    if keywords:
        # 체험단 미션의 키워드는 본문 기준이다 (제목·해시태그만으로는 미달)
        missing = [k for k in keywords if k not in prose]
        checks.append({
            "key": "keywords", "label": "키워드",
            "ok": not missing,
            "detail": "모두 포함" if not missing else "빠진 키워드: " + ", ".join(missing),
        })

    min_photos = mission.get("min_photos") or 0
    files = {f for b in blocks if b.get("type") == "image" for f in b.get("files", [])}
    if draft.get("cover_image"):
        files.add(draft["cover_image"])
    photos = len(files)  # 같은 사진을 두 번 세지 않는다
    checks.append({
        "key": "photos", "label": "사진 수",
        "ok": photos >= min_photos,
        "detail": f"{photos}장 / 최소 {min_photos}장",
    })

    min_chars = mission.get("min_chars") or 0
    chars = len(re.sub(r"\s", "", prose))
    checks.append({
        "key": "chars", "label": "글자 수",
        "ok": chars >= min_chars,
        "detail": f"{chars}자 (공백 제외) / 최소 {min_chars}자",
    })

    if mission.get("map_required"):
        has_map = bool(draft.get("place_query")) or any(b.get("type") == "map" for b in blocks)
        checks.append({"key": "map", "label": "지도 첨부", "ok": has_map,
                       "detail": "첨부됨" if has_map else "지도 없음"})

    if mission.get("video_required"):
        has_video = any(b.get("type") == "video" for b in blocks) or any(
            str(f).lower().endswith(".gif") for f in files)  # 미션의 "동영상 or GIF"
        checks.append({"key": "video", "label": "동영상/GIF", "ok": has_video,
                       "detail": "첨부됨" if has_video else "동영상 없음"})

    if mission.get("disclosure_required"):
        disc = draft.get("disclosure") or {}
        ok = bool(disc.get("image") or disc.get("text"))
        checks.append({"key": "disclosure", "label": "공정위 표시 (맨 위)", "ok": ok,
                       "detail": "맨 위에 표시" if ok else "공정위 배너/문구 없음"})

    return {"passed": all(c["ok"] for c in checks), "checks": checks}
