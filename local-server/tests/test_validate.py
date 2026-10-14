from app.validate import validate

MISSION = {
    "keywords": ["발산미용실", "마곡미용실"],
    "min_photos": 3,
    "min_chars": 30,
    "map_required": True,
    "video_required": True,
    "disclosure_required": True,
}


def make_draft(**over):
    d = {
        "title": "발산미용실 그라디헤어 후기",
        "cover_image": "/c.jpg",
        "place_query": "그라디헤어",
        "info_line": "🅿️ 주차 가능",
        "disclosure": {"image": "/b.png", "text": "협찬 받아 작성"},
        "blocks": [
            {"type": "text", "text": "발산미용실이자 마곡미용실 찾다가 다녀왔어요 정말 만족스러웠답니다 다음에도 또 방문할게요"},
            {"type": "image", "files": ["/1.jpg", "/2.jpg"]},
            {"type": "video", "file": "/v.mp4"},
        ],
        "tags": [],
    }
    d.update(over)
    return d


def check(result, key):
    return next(c for c in result["checks"] if c["key"] == key)


def test_all_pass():
    r = validate(make_draft(), MISSION)
    assert r["passed"] is True
    assert all(c["ok"] for c in r["checks"])


def test_missing_keyword_reports_which():
    d = make_draft(blocks=[{"type": "text", "text": "다녀왔어요 " * 10},
                           {"type": "image", "files": ["/1.jpg", "/2.jpg"]},
                           {"type": "video", "file": "/v.mp4"}])
    r = validate(d, MISSION)
    c = check(r, "keywords")
    assert c["ok"] is False
    assert "마곡미용실" in c["detail"]
    assert r["passed"] is False


def test_photo_count_includes_cover_but_not_banner():
    # 커버 1 + 본문 2 = 3장 → 통과, 공정위 배너는 세지 않음
    assert check(validate(make_draft(), MISSION), "photos")["ok"] is True
    d = make_draft(cover_image=None)
    c = check(validate(d, MISSION), "photos")
    assert c["ok"] is False
    assert "2" in c["detail"]


def test_chars_counted_without_spaces():
    d = make_draft(blocks=[{"type": "text", "text": "발산미용실 마곡미용실 " + "가 " * 10},
                           {"type": "image", "files": ["/1.jpg", "/2.jpg"]},
                           {"type": "video", "file": "/v.mp4"}])
    # 공백 제외: 5 + 5 + 10 = 20자 (+ 정보줄은 제외) → 30 미만
    c = check(validate(d, MISSION), "chars")
    assert c["ok"] is False


def test_map_video_disclosure_required():
    d = make_draft(place_query=None, disclosure={}, blocks=[{"type": "text", "text": "발산미용실 마곡미용실 " * 5}])
    r = validate(d, {**MISSION, "min_photos": 0})
    assert check(r, "map")["ok"] is False
    assert check(r, "video")["ok"] is False
    assert check(r, "disclosure")["ok"] is False


def test_map_block_counts_as_map():
    d = make_draft(place_query=None, blocks=make_draft()["blocks"] + [{"type": "map", "query": "x"}])
    assert check(validate(d, MISSION), "map")["ok"] is True


def test_optional_checks_skipped_when_not_required():
    mission = {"keywords": [], "min_photos": 0, "min_chars": 0}
    r = validate(make_draft(place_query=None, disclosure={}, blocks=[]), mission)
    assert r["passed"] is True
    keys = {c["key"] for c in r["checks"]}
    assert "map" not in keys and "video" not in keys


def test_hashtag_line_not_counted_as_keyword_usage_or_chars():
    d = make_draft(blocks=[{"type": "text", "text": "#발산미용실 #마곡미용실"},
                           {"type": "image", "files": ["/1.jpg", "/2.jpg"]},
                           {"type": "video", "file": "/v.mp4"}])
    r = validate(d, MISSION)
    # 해시태그·제목에만 있는 키워드는 본문 사용으로 치지 않는다
    assert "마곡미용실" in check(r, "keywords")["detail"]
    assert "발산미용실" in check(r, "keywords")["detail"]


def test_photos_counted_by_unique_file():
    d = make_draft(cover_image="/1.jpg")  # 커버가 본문 사진과 같은 파일
    c = check(validate(d, MISSION), "photos")
    assert c["ok"] is False and "2장" in c["detail"]


def test_gif_counts_as_video_mission():
    d = make_draft(blocks=[{"type": "text", "text": "발산미용실이자 마곡미용실 찾다가 다녀왔어요 정말 만족스러웠답니다"},
                           {"type": "image", "files": ["/1.jpg", "/2.jpg"]},
                           {"type": "image", "files": ["/clip.gif"]}])
    c = check(validate(d, MISSION), "video")
    assert c["ok"] is True
