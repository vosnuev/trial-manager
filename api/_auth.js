// Vercel 서버리스 함수 공용 토큰 검사.
// 이 앱은 개인용이라 로그인이 없고, 서버 함수가 비밀 키로 Supabase에 접근한다.
// 그래서 함수 앞단에서 X-Trial-Token 헤더가 Vercel 환경변수 TRIAL_API_TOKEN과 같은지 확인한다.
// - 환경변수가 없거나 32자 미만이면 열어 두지 않고 503 (fail-closed, 약한 토큰 방지)
// - 대시보드에 붙여넣을 때 섞인 앞뒤 공백·줄바꿈은 제거하고 비교
// - 비교는 timingSafeEqual (길이 차이로 정보가 새지 않게 SHA-256으로 길이를 맞춘 뒤 비교)
// 파일명이 _ 로 시작하므로 Vercel은 이 파일을 엔드포인트로 노출하지 않는다.
import { createHash, timingSafeEqual } from 'node:crypto';

const MIN_TOKEN_LENGTH = 32;
const digest = (value) => createHash('sha256').update(value, 'utf8').digest();

export function checkApiToken(req, res) {
  const expected = (process.env.TRIAL_API_TOKEN || '').trim();
  if (expected.length < MIN_TOKEN_LENGTH) {
    res.status(503).json({ detail: '서버 접근 토큰이 설정되지 않았거나 너무 짧습니다.' });
    return false;
  }
  const given = req.headers?.['x-trial-token'];
  if (typeof given !== 'string' || !given || !timingSafeEqual(digest(given), digest(expected))) {
    res.status(401).json({ detail: '토큰이 없거나 맞지 않습니다.', code: 'invalid_token' });
    return false;
  }
  return true;
}
