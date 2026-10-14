import json
from pathlib import Path
import shutil
import subprocess

import pytest
from PIL import Image

from app.media import process_upload, MediaError

GPS_IFD = 0x8825


def make_jpeg_with_gps(path, orientation=1):
    im = Image.new("RGB", (40, 20), (200, 10, 10))
    exif = Image.Exif()
    exif[0x0112] = orientation
    exif[0x010F] = "Apple"
    exif.get_ifd(GPS_IFD)[2] = (37.0, 33.0, 10.0)  # 위도
    im.save(path, exif=exif.tobytes())


def test_image_gps_and_exif_removed(tmp_path):
    src = tmp_path / "IMG_0001.JPG"
    make_jpeg_with_gps(src)
    out = process_upload(src.read_bytes(), src.name, tmp_path / "out")
    assert out["kind"] == "image"
    with Image.open(out["path"]) as im:
        exif = im.getexif()
        assert GPS_IFD not in exif
        assert len(exif) == 0


def test_orientation_applied_before_strip(tmp_path):
    src = tmp_path / "rot.jpg"
    make_jpeg_with_gps(src, orientation=6)  # 90도 회전 정보
    out = process_upload(src.read_bytes(), src.name, tmp_path / "out")
    with Image.open(out["path"]) as im:
        assert im.size == (20, 40)  # 회전이 픽셀에 반영됨


def test_png_converted_keeps_png(tmp_path):
    src = tmp_path / "banner.png"
    Image.new("RGBA", (10, 10), (0, 0, 0, 0)).save(src)
    out = process_upload(src.read_bytes(), src.name, tmp_path / "out")
    assert out["path"].endswith(".png")


def test_unique_names_no_overwrite(tmp_path):
    src = tmp_path / "a.jpg"
    make_jpeg_with_gps(src)
    a = process_upload(src.read_bytes(), "a.jpg", tmp_path / "out")
    b = process_upload(src.read_bytes(), "a.jpg", tmp_path / "out")
    assert a["path"] != b["path"]


def test_path_traversal_name_is_sanitized(tmp_path):
    src = tmp_path / "a.jpg"
    make_jpeg_with_gps(src)
    out = process_upload(src.read_bytes(), "../../evil.jpg", tmp_path / "out")
    assert str(tmp_path / "out") in out["path"]


def test_unknown_type_rejected(tmp_path):
    with pytest.raises(MediaError):
        process_upload(b"hello", "notes.txt", tmp_path / "out")


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg 필요")
def test_video_location_metadata_removed(tmp_path):
    src = tmp_path / "v.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=64x64:rate=10",
                    "-t", "1", "-pix_fmt", "yuv420p", "-metadata", "location=+37.5665+126.9780/",
                    str(src)], check=True)
    out = process_upload(src.read_bytes(), "v.mp4", tmp_path / "out")
    assert out["kind"] == "video"
    probe = subprocess.run(["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", out["path"]],
                           capture_output=True, text=True, check=True)
    tags = json.loads(probe.stdout)["format"].get("tags", {})
    assert not any("location" in k.lower() for k in tags)


def test_video_without_ffmpeg_leaves_no_files(tmp_path, monkeypatch):
    import app.media as media
    monkeypatch.setattr(media.shutil, "which", lambda _: None)
    out_dir = tmp_path / "out"
    with pytest.raises(MediaError):
        process_upload(b"fake video bytes", "IMG_0001.MOV", out_dir)
    assert not out_dir.exists() or list(out_dir.iterdir()) == []


def test_png_with_exif_gps_is_stripped(tmp_path):
    src = tmp_path / "gps.png"
    im = Image.new("RGBA", (10, 10), (0, 0, 0, 255))
    exif = Image.Exif()
    exif.get_ifd(GPS_IFD)[2] = (37.0, 33.0, 10.0)
    im.save(src, exif=exif.tobytes())
    out = process_upload(src.read_bytes(), src.name, tmp_path / "out")
    with Image.open(out["path"]) as im2:
        assert GPS_IFD not in im2.getexif()
        assert "exif" not in im2.info


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg 필요")
def test_video_also_produces_gif_under_size_limit(tmp_path):
    from app.media import GIF_MAX_BYTES
    src = tmp_path / "clip.mov"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=720x1280:rate=30",
                    "-t", "15", "-pix_fmt", "yuv420p", str(src)], check=True)
    out = process_upload(src.read_bytes(), "clip.mov", tmp_path / "out")
    assert out["kind"] == "video"
    gif = tmp_path / "out" / out["gif"]
    assert gif.suffix == ".gif" and gif.stat().st_size <= GIF_MAX_BYTES
    with Image.open(gif) as im:
        assert im.format == "GIF" and im.n_frames > 1
        assert max(im.size) <= 720
        # 길이 상한(초) 안의 프레임 수만
        assert im.n_frames <= 12 * 10 + 1
    assert Path(out["path"]).stem == gif.stem  # 영상과 GIF는 같은 이름으로 짝지어진다
