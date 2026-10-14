import numpy as np
from PIL import Image

from app import faces


def save(path, arr):
    Image.fromarray(arr).save(path)


def test_blank_image_has_no_faces(tmp_path):
    p = tmp_path / "blank.jpg"
    save(p, np.full((400, 600, 3), 200, np.uint8))
    assert faces.detect(p) == []


def test_pixelate_changes_only_inside_box(tmp_path):
    rng = np.random.default_rng(0)
    arr = rng.integers(0, 255, (200, 300, 3), dtype=np.uint8)
    p = tmp_path / "a.png"
    save(p, arr)
    faces.pixelate_file(p, p, [(100, 50, 60, 60)], pad=0)
    out = np.array(Image.open(p))
    assert not np.array_equal(out[50:110, 100:160], arr[50:110, 100:160])  # 얼굴 칸은 바뀜
    assert np.array_equal(out[:, :80], arr[:, :80])  # 바깥은 그대로
    assert np.array_equal(out[150:, :], arr[150:, :])


def test_toggle_on_then_off_restores_original(tmp_path, monkeypatch):
    rng = np.random.default_rng(1)
    arr = rng.integers(0, 255, (200, 300, 3), dtype=np.uint8)
    media = tmp_path / "media"
    media.mkdir()
    p = media / "IMG_1.png"
    save(p, arr)
    monkeypatch.setattr(faces, "detect", lambda path: [(100, 50, 60, 60)])

    assert faces.set_mosaic(p, tmp_path / "originals", on=True) == {"faces": 1, "mosaic": True}
    assert not np.array_equal(np.array(Image.open(p)), arr)
    assert (tmp_path / "originals" / "IMG_1.png").exists()

    faces.set_mosaic(p, tmp_path / "originals", on=False)
    assert np.array_equal(np.array(Image.open(p)), arr)  # 원본 복원

    faces.set_mosaic(p, tmp_path / "originals", on=True)  # 다시 켜도 원본 기준
    assert not np.array_equal(np.array(Image.open(p)), arr)


def test_off_without_original_is_noop(tmp_path):
    p = tmp_path / "x.png"
    arr = np.zeros((50, 50, 3), np.uint8)
    save(p, arr)
    assert faces.set_mosaic(p, tmp_path / "originals", on=False)["mosaic"] is False
    assert np.array_equal(np.array(Image.open(p)), arr)


def test_mosaic_video_pixelates_frames(tmp_path, monkeypatch):
    import cv2
    src, dst = tmp_path / "v.mp4", tmp_path / "m.mp4"
    rng = np.random.default_rng(2)
    w = cv2.VideoWriter(str(src), cv2.VideoWriter_fourcc(*"mp4v"), 10, (160, 120))
    frames = [rng.integers(0, 255, (120, 160, 3), dtype=np.uint8) for _ in range(10)]
    for f in frames:
        w.write(f)
    w.release()
    monkeypatch.setattr(faces, "detect_array", lambda img: [(40, 30, 40, 40)])
    assert faces.mosaic_video(src, dst) > 0
    cap = cv2.VideoCapture(str(dst))
    ok, first = cap.read()
    cap.release()
    assert ok
    block = first[30:70, 40:80].astype(int)
    assert np.abs(np.diff(block, axis=1)).mean() < np.abs(np.diff(frames[0][30:70, 40:80].astype(int), axis=1)).mean()
