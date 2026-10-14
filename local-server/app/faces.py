"""사진·영상 속 얼굴 모자이크 (OpenCV YuNet, 맥 로컬에서만 처리).

- 기본은 꺼짐. 사용자가 '얼굴 모자이크'를 켠 파일만 처리한다.
- 켜면 원본을 originals/에 보관하고 media/에는 모자이크본을 둔다. 끄면 원본으로 되돌린다.
- 영상은 원본 영상은 그대로 두고, 블로그에 들어가는 GIF의 프레임마다 얼굴을 가린다.
"""
from __future__ import annotations

import shutil
from pathlib import Path

import cv2
import numpy as np

MODEL = Path(__file__).resolve().parents[1] / "models" / "face_detection_yunet_2023mar.onnx"
SCORE = 0.6
DETECT_MAX_SIDE = 1280


def _read(path: Path) -> np.ndarray:
    img = cv2.imdecode(np.fromfile(str(path), np.uint8), cv2.IMREAD_COLOR)  # 한글 경로 대응
    if img is None:
        raise ValueError(f"이미지를 열 수 없음: {path}")
    return img


def _write(path: Path, img: np.ndarray):
    ok, buf = cv2.imencode(path.suffix or ".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 92])
    if not ok:
        raise ValueError(f"이미지 저장 실패: {path}")
    buf.tofile(str(path))


def detect(path: Path) -> list[tuple[int, ...]]:
    return detect_array(_read(path))


def detect_array(img: np.ndarray) -> list[tuple[int, ...]]:
    """얼굴 상자 목록 (x, y, w, h). 큰 사진은 줄여서 찾고 좌표를 원래 크기로 되돌린다."""
    h, w = img.shape[:2]
    scale = min(1.0, DETECT_MAX_SIDE / max(h, w))
    small = cv2.resize(img, (int(w * scale), int(h * scale))) if scale < 1 else img
    det = cv2.FaceDetectorYN.create(str(MODEL), "", (small.shape[1], small.shape[0]), SCORE)
    _, found = det.detect(small)
    if found is None:
        return []
    return [tuple(int(v / scale) for v in f[:4]) for f in found]


def pixelate_file(src: Path, dst: Path, boxes, pad: float = 0.2, block: int = 12):
    _write(dst, pixelate_array(_read(src), boxes, pad, block))


def pixelate_array(img: np.ndarray, boxes, pad: float = 0.2, block: int = 12) -> np.ndarray:
    img = img.copy()
    H, W = img.shape[:2]
    for x, y, w, h in boxes:
        px, py = int(w * pad), int(h * pad)
        x0, y0 = max(0, x - px), max(0, y - py)
        x1, y1 = min(W, x + w + px), min(H, y + h + py)
        if x1 <= x0 or y1 <= y0:
            continue
        roi = img[y0:y1, x0:x1]
        cells = max(1, min(roi.shape[0], roi.shape[1]) // block)
        tiny = cv2.resize(roi, (max(1, roi.shape[1] * cells // max(roi.shape[:2])),
                                max(1, roi.shape[0] * cells // max(roi.shape[:2]))),
                          interpolation=cv2.INTER_LINEAR)
        img[y0:y1, x0:x1] = cv2.resize(tiny, (roi.shape[1], roi.shape[0]), interpolation=cv2.INTER_NEAREST)
    return img


def set_mosaic(path: Path, originals: Path, on: bool) -> dict:
    """사진 모자이크 켜기/끄기. 처음 켤 때 지금 파일을 원본으로 보관한다."""
    orig = originals / path.name
    if on:
        if not orig.exists():
            originals.mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, orig)
        boxes = detect(orig)
        pixelate_file(orig, path, boxes)
        return {"faces": len(boxes), "mosaic": True}
    if orig.exists():
        shutil.copy2(orig, path)
    return {"faces": None, "mosaic": False}


def mosaic_video(src: Path, dst: Path, max_seconds: float = 10.0) -> int:
    """영상 앞부분(max_seconds)의 프레임마다 얼굴을 가린 영상을 만든다 (GIF 재료). 찾은 얼굴 수 합계를 돌려준다."""
    cap = cv2.VideoCapture(str(src))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    out = cv2.VideoWriter(str(dst), cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
    total, frames, boxes = 0, 0, []
    try:
        while frames < fps * max_seconds:
            ok, frame = cap.read()
            if not ok:
                break
            if frames % 3 == 0:  # 3프레임마다 찾고 사이 프레임은 같은 위치를 가린다 (속도)
                boxes = detect_array(frame)
                total += len(boxes)
            out.write(pixelate_array(frame, boxes))
            frames += 1
    finally:
        cap.release()
        out.release()
    return total
