from app.draft import assemble_draft, SECTION_ORDER

CAMPAIGN = {
    "name": "그라디헤어 마곡발산점",
    "place_query": "그라디헤어 마곡발산점",
    "naver_place_url": "https://naver.me/abc",
    "blog_category": "뷰티인",
    "disclosure": {"image": "/b.png", "text": "협찬 문구"},
}

MEDIA = [
    {"path": "/cover.jpg", "kind": "image", "section": "cover"},
    {"path": "/ext1.jpg", "kind": "image", "section": "exterior"},
    {"path": "/ext2.jpg", "kind": "image", "section": "exterior"},
    {"path": "/in1.jpg", "kind": "image", "section": "interior"},
    {"path": "/res1.jpg", "kind": "image", "section": "result"},
    {"path": "/res2.jpg", "kind": "image", "section": "result"},
    {"path": "/v.mp4", "kind": "video", "section": "result"},
]

WRITING = {
    "title": "발산미용실 그라디헤어, 레이어드컷 후기",
    "info_line": "🅿️ 주차 가능\n⏰ 10:00 ~ 20:00",
    "sections": {
        "intro": "오늘은 발산미용실 다녀온 후기예요~",
        "interior": "내부가 깔끔했어요",
        "result": "결과 대만족!!",
        "closing": "마곡미용실 찾으시면 추천해요",
        "process": "",
    },
    "hashtags": ["발산미용실", "#마곡미용실"],
}


def types(draft):
    return [b["type"] for b in draft["blocks"]]


def test_header_fields():
    d = assemble_draft(CAMPAIGN, MEDIA, WRITING)
    assert d["title"] == WRITING["title"]
    assert d["cover_image"] == "/cover.jpg"
    assert d["place_query"] == "그라디헤어 마곡발산점"
    assert d["info_line"] == WRITING["info_line"]
    assert d["disclosure"] == CAMPAIGN["disclosure"]
    assert d["category"] == "뷰티인"
    assert d["tags"] == ["발산미용실", "마곡미용실"]


def test_exterior_collage_comes_before_intro_text():
    d = assemble_draft(CAMPAIGN, MEDIA, WRITING)
    first = d["blocks"][0]
    assert first == {"type": "image", "files": ["/ext1.jpg", "/ext2.jpg"], "layout": "collage"}
    assert d["blocks"][1] == {"type": "text", "text": "오늘은 발산미용실 다녀온 후기예요~"}


def test_sections_follow_template_order_and_skip_empty():
    d = assemble_draft(CAMPAIGN, MEDIA, WRITING)
    texts = [b["text"] for b in d["blocks"] if b["type"] == "text"]
    assert texts.index("내부가 깔끔했어요") < texts.index("결과 대만족!!") < texts.index("마곡미용실 찾으시면 추천해요")
    assert "" not in texts


def test_single_photo_section_uses_single_layout():
    d = assemble_draft(CAMPAIGN, MEDIA, WRITING)
    assert {"type": "image", "files": ["/in1.jpg"], "layout": "single"} in d["blocks"]


def test_video_after_result_before_closing_then_map_link_and_hashtags_last():
    d = assemble_draft(CAMPAIGN, MEDIA, WRITING, include_video=True)  # 영상 원본 첨부는 선택 사항
    t = types(d)
    vi = t.index("video")
    res_text = next(i for i, b in enumerate(d["blocks"]) if b.get("text") == "결과 대만족!!")
    close = next(i for i, b in enumerate(d["blocks"]) if b.get("text") == "마곡미용실 찾으시면 추천해요")
    assert res_text < vi < close
    assert d["blocks"][-2] == {"type": "oglink", "url": "https://naver.me/abc"}
    assert d["blocks"][-1] == {"type": "text", "text": "#발산미용실 #마곡미용실"}


def test_cover_falls_back_to_first_exterior_photo():
    media = [m for m in MEDIA if m["section"] != "cover"]
    d = assemble_draft(CAMPAIGN, media, WRITING)
    assert d["cover_image"] == "/ext1.jpg"


def test_unknown_section_photos_go_to_etc_before_closing():
    media = MEDIA + [{"path": "/x.jpg", "kind": "image", "section": "weird"}]
    d = assemble_draft(CAMPAIGN, media, WRITING)
    idx = d["blocks"].index({"type": "image", "files": ["/x.jpg"], "layout": "single"})
    close = next(i for i, b in enumerate(d["blocks"]) if b.get("text") == "마곡미용실 찾으시면 추천해요")
    assert idx < close


def test_section_order_constant():
    assert SECTION_ORDER[0] == "exterior" and SECTION_ORDER[-1] == "closing"


def test_auto_cover_is_not_duplicated_in_body():
    media = [m for m in MEDIA if m["section"] != "cover"]
    d = assemble_draft(CAMPAIGN, media, WRITING)
    body_files = [f for b in d["blocks"] if b["type"] == "image" for f in b["files"]]
    assert d["cover_image"] not in body_files


def test_gif_from_video_goes_into_its_section_and_video_is_not_uploaded():
    media = [m for m in MEDIA if m["kind"] != "video"] + [
        {"path": "/clip.gif", "kind": "gif", "section": "process"},
        {"path": "/clip.mov", "kind": "video", "section": "process"},
    ]
    d = assemble_draft(CAMPAIGN, media, WRITING)
    assert "video" not in types(d)
    assert {"type": "image", "files": ["/clip.gif"], "layout": "single"} in d["blocks"]
    assert d["cover_image"] != "/clip.gif"


def test_required_hashtags_merged_first_and_deduped():
    camp = {**CAMPAIGN, "required_hashtags": ["#필수태그", "발산미용실"]}
    d = assemble_draft(camp, MEDIA, WRITING)
    assert d["tags"][:2] == ["필수태그", "발산미용실"]
    assert d["tags"].count("발산미용실") == 1


def test_store_links_placed_at_start_of_body():
    camp = {**CAMPAIGN, "extra_links": ["https://www.instagram.com/gradihair"]}
    d = assemble_draft(camp, MEDIA, WRITING)
    assert d["blocks"][0] == {"type": "oglink", "url": "https://www.instagram.com/gradihair"}
