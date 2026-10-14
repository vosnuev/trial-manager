from app.disclosure import parse_disclosure


def test_html_with_link_image_and_text():
    html = '<a href="https://www.reviewnote.co.kr"><img src="https://cdn.x/banner.png" alt="협찬"></a><p>본 포스팅은 <b>무상 제공</b>받아 작성했습니다.</p>'
    d = parse_disclosure(html)
    assert d["image_url"] == "https://cdn.x/banner.png"
    assert d["link"] == "https://www.reviewnote.co.kr"
    assert d["text"] == "본 포스팅은 무상 제공받아 작성했습니다."


def test_plain_text():
    d = parse_disclosure("  리뷰노트를 통해 제공받았습니다.  ")
    assert d == {"image_url": None, "link": None, "text": "리뷰노트를 통해 제공받았습니다."}


def test_bare_image_url():
    d = parse_disclosure("https://reviewnote.cloud/gongjeong/v1/image.webp?applyId=abc")
    assert d["image_url"].startswith("https://reviewnote.cloud/")
    assert d["text"] is None


def test_script_and_style_ignored():
    d = parse_disclosure('<script>alert(1)</script><style>p{}</style><span>협찬</span>')
    assert d["text"] == "협찬"
    assert d["image_url"] is None


def test_non_http_image_rejected():
    d = parse_disclosure('<img src="javascript:alert(1)"><img src="file:///etc/passwd">')
    assert d["image_url"] is None
