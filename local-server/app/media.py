"""업로드된 사진·영상을 저장하면서 위치정보(EXIF GPS 등)를 지운다.

- 사진: 회전 정보를 픽셀에 반영한 뒤 메타데이터 없이 다시 저장한다. HEIC는 JPG로 바꾼다.
- 영상: ffmpeg로 재인코딩 없이 메타데이터만 지운다 (location 태그 포함).
"""
import re
import shutil
import subprocess
import tempfile
import uuid
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageOps

try:  # 아이폰 HEIC 지원
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:  # pragma: no cover
    pass

GIF_MAX_BYTES = int(9.5 * 1024 * 1024)  # 블로그 업로드가 무겁지 않게 10MB 아래로
GIF_MAX_SECONDS = 10
# (가로/세로 중 긴 쪽 px, fps) — 용량을 넘으면 다음 단계로 줄인다
GIF_STEPS = [(540, 12), (480, 12), (400, 10), (320, 10), (270, 8)]

IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".gif"}
VIDEO_EXT = {".mp4", ".mov", ".m4v"}


class MediaError(ValueError):
    pass


def _safe_stem(name: str) -> str:
    stem = Path(name).stem
    stem = re.sub(r"[^\w가-힣-]", "_", stem)[:40] or "file"
    return f"{stem}_{uuid.uuid4().hex[:8]}"


def process_upload(data: bytes, filename: str, dest_dir: Path) -> dict:
    dest_dir = Path(dest_dir)
    dest_dir.mkdir(parents=True, exist_ok=True)
    ext = Path(filename).suffix.lower()
    stem = _safe_stem(filename)

    if ext in IMAGE_EXT:
        return _process_image(data, ext, dest_dir / stem)
    if ext in VIDEO_EXT:
        return _process_video(data, ext, dest_dir / stem)
    raise MediaError(f"지원하지 않는 파일 형식: {ext or filename}")


def _process_image(data: bytes, ext: str, base: Path) -> dict:
    if ext == ".gif":  # 움짤은 프레임 보존을 위해 그대로 (GIF는 GPS EXIF가 없다)
        path = base.with_suffix(".gif")
        path.write_bytes(data)
        return {"kind": "image", "path": str(path), "name": path.name}
    try:
        im = Image.open(BytesIO(data))
        im = ImageOps.exif_transpose(im)
    except Exception as e:
        raise MediaError(f"이미지를 열 수 없음: {e}") from e
    im.info.clear()  # exif·xmp 등 메타데이터를 명시적으로 비운다
    keep_png = ext == ".png" or im.mode in ("RGBA", "LA", "P") and ext != ".heic"
    if keep_png:
        path = base.with_suffix(".png")
        im.save(path, format="PNG")  # exif 인자를 주지 않으면 메타데이터가 저장되지 않는다
    else:
        path = base.with_suffix(".jpg")
        im.convert("RGB").save(path, format="JPEG", quality=92)
    return {"kind": "image", "path": str(path), "name": path.name}


def _process_video(data: bytes, ext: str, base: Path) -> dict:
    # ffmpeg 확인을 먼저 한다: 없으면 위치정보가 남은 원본을 어디에도 쓰지 않는다
    if not shutil.which("ffmpeg"):
        raise MediaError("영상 위치정보를 지우려면 ffmpeg가 필요합니다 (brew install ffmpeg)")
    out = base.with_suffix(ext)
    # 원본은 media 폴더 밖 임시 파일에 둔다 (목록에 노출되지 않게)
    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(data)
        raw = Path(tmp.name)
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw),
             "-map", "0", "-map_metadata", "-1", "-map_metadata:s", "-1",
             "-c", "copy", "-movflags", "+faststart", str(out)],
            check=True, capture_output=True, timeout=600)
    except subprocess.CalledProcessError as e:
        out.unlink(missing_ok=True)
        raise MediaError(f"영상 처리 실패: {e.stderr.decode(errors='ignore')[:200]}") from e
    except subprocess.TimeoutExpired as e:
        out.unlink(missing_ok=True)
        raise MediaError("영상 처리 시간 초과 (10분)") from e
    finally:
        raw.unlink(missing_ok=True)
    gif = make_gif(out, out.with_suffix(".gif"))
    return {"kind": "video", "path": str(out), "name": out.name, "gif": gif.name}


def make_gif(video: Path, gif: Path) -> Path:
    """영상 앞부분(최대 GIF_MAX_SECONDS초)을 GIF로 만든다. 용량 상한을 넘으면 크기·fps를 줄여 다시 만든다."""
    for size, fps in GIF_STEPS:
        vf = (f"fps={fps},scale='if(gt(iw,ih),{size},-2)':'if(gt(iw,ih),-2,{size})':flags=lanczos,"
              "split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4")
        try:
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-t", str(GIF_MAX_SECONDS), "-i", str(video),
                            "-vf", vf, "-loop", "0", str(gif)], check=True, capture_output=True, timeout=300)
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as e:
            gif.unlink(missing_ok=True)
            raise MediaError(f"GIF 변환 실패: {e}") from e
        if gif.stat().st_size <= GIF_MAX_BYTES:
            return gif
    gif.unlink(missing_ok=True)
    raise MediaError("GIF가 너무 커서 만들 수 없어요. 더 짧은 영상을 올려 주세요.")
