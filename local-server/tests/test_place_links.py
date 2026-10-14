from app.extract import store_links


def test_store_links_from_place_page():
    text = "전화번호\n0507-1469-3021\n홈페이지\nhttps://www.instagram.com/gradihair\nhttps://gradihair.co.kr/\n편의\n주차"
    links = ["https://m.place.naver.com/x", "https://www.instagram.com/gradihair", "https://booking.naver.com/a",
             "https://blog.naver.com/someone/22334455", "https://www.instagram.com/p/AbC123/"]
    out = store_links(text, links)
    urls = [l["url"] for l in out]
    assert urls == ["https://www.instagram.com/gradihair", "https://gradihair.co.kr/"]
    assert out[0]["label"] == "인스타그램" and out[1]["label"] == "홈페이지"


def test_reviewer_blogs_and_posts_are_not_store_links():
    out = store_links("리뷰\n좋아요", ["https://blog.naver.com/reviewer/1", "https://www.instagram.com/p/xyz/"])
    assert out == []
