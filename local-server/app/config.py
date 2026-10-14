import os
from pathlib import Path

PROFILE_DIR = Path(os.environ.get("TRIAL_PROFILE_DIR", Path.home() / ".trial-automation" / "browser-profile"))
DATA_DIR = Path(os.environ.get("TRIAL_DATA_DIR", Path.home() / "Desktop" / "작업" / "체험단 자동화" / "campaigns"))
BLOG_ID = os.environ.get("NAVER_BLOG_ID", "hi---0")
# 웹앱 ↔ 로컬 서버 공유 토큰. 아이폰(Tailscale)에서 접속해도 남이 발행 버튼을 못 누르게 한다.
LOCAL_TOKEN = os.environ.get("TRIAL_LOCAL_TOKEN", "")
ALLOWED_ORIGINS = [o for o in os.environ.get(
    "TRIAL_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o]
