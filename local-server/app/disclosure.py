"""체험단 사이트가 주는 공정위 표시(HTML 코드 / 이미지 주소 / 텍스트)를 해석한다.

스마트에디터에는 HTML을 그대로 넣을 수 없으므로 [배너 이미지 + 문구 + 링크]로 나눈다.
"""
import re
from html.parser import HTMLParser

URL_RE = re.compile(r"^https?://\S+$", re.I)
IMG_EXT_RE = re.compile(r"\.(png|jpe?g|gif|webp)(\?|$)|/image\.|gongjeong", re.I)


class _Parser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.image = None
        self.link = None
        self.text: list[str] = []
        self._skip = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("script", "style"):
            self._skip += 1
        elif tag == "img" and not self.image and _is_http(a.get("src")):
            self.image = a["src"]
        elif tag == "a" and not self.link and _is_http(a.get("href")):
            self.link = a["href"]

    def handle_endtag(self, tag):
        if tag in ("script", "style") and self._skip:
            self._skip -= 1

    def handle_data(self, data):
        if not self._skip:
            self.text.append(data)


def _is_http(url) -> bool:
    return bool(url) and url.strip().lower().startswith(("http://", "https://"))


def parse_disclosure(raw: str) -> dict:
    raw = (raw or "").strip()
    if URL_RE.match(raw) and IMG_EXT_RE.search(raw):
        return {"image_url": raw, "link": None, "text": None}
    p = _Parser()
    p.feed(raw)
    text = re.sub(r"\s+", " ", "".join(p.text)).strip() or None
    return {"image_url": p.image, "link": p.link, "text": text}
