from app.extract import normalize_channel


def test_title_tag_wins():
    assert normalize_channel("blog", "[서울 관악][릴스] 최고곱") == "reels"
    assert normalize_channel(None, "[클립] 어딘가") == "clip"


def test_llm_values_mapped():
    assert normalize_channel("instagram", "") == "reels"
    assert normalize_channel("reels", "") == "reels"
    assert normalize_channel("clip", "") == "clip"
    assert normalize_channel("blog", "[서울/강서구] 그라디헤어") == "blog"
    assert normalize_channel(None, "") == "blog"
    assert normalize_channel("youtube", "") == "etc"
