import os
from pathlib import Path

PROFILE_DIR = Path(os.environ.get("TRIAL_PROFILE_DIR", Path.home() / ".trial-automation" / "browser-profile"))
DATA_DIR = Path(os.environ.get("TRIAL_DATA_DIR", Path.home() / "Desktop" / "작업" / "체험단 자동화" / "campaigns"))
BLOG_ID = os.environ.get("NAVER_BLOG_ID", "hi---0")
