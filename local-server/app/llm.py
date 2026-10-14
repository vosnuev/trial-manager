"""LLM 호출. 기본은 로컬 Claude Code 헤드리스(`claude -p`, 구독 사용량 사용).

ANTHROPIC_API_KEY가 있으면 나중에 API 호출로 바꿀 수 있도록 이 파일 한 곳에만 둔다.
"""
import json
import os
import re
import subprocess

MODEL = os.environ.get("TRIAL_LLM_MODEL", "sonnet")


class LLMError(RuntimeError):
    pass


def _extract_json(text: str) -> dict:
    text = text.strip()
    m = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, re.S)
    if m:
        text = m.group(1)
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end < 0:
        raise LLMError(f"JSON이 없는 응답: {text[:200]}")
    return json.loads(text[start:end + 1])


def ask_json(prompt: str, timeout: int = 300) -> dict:
    proc = subprocess.run(
        ["claude", "-p", "--output-format", "json", "--model", MODEL],
        input=prompt, capture_output=True, text=True, timeout=timeout)
    try:
        envelope = json.loads(proc.stdout)
    except json.JSONDecodeError as e:
        raise LLMError(f"claude 응답 해석 실패: {proc.stderr[:300] or proc.stdout[:300]}") from e
    if envelope.get("is_error"):
        raise LLMError(f"claude 오류: {envelope.get('result')}")
    return _extract_json(envelope.get("result", ""))
