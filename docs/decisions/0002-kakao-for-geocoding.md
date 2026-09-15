# 0002. Geocoding API로 Kakao Local 선택

## 상태
✅ 수락 (2026-09-16)

## 컨텍스트
"체험단 주소"를 입력하면 지도에 표시할 수 있도록 **위도/경도 좌표**로 변환하는 기능이 필요했다. 이걸 Geocoding (지오코딩)이라고 부른다.

비유: 주소를 외계어로 쓰면 지도 앱이 이해를 못 한다. **번역기**가 필요한 셈.

## 고려한 옵션

| 옵션 | 한 줄 설명 | 무료 tier | 한국 주소 정확도 |
|------|------|------|------|
| **Kakao Local API** | 카카오가 제공하는 주소 검색 API | 월 300만건 | ⭐⭐⭐⭐⭐ |
| **Naver Cloud Geocoding** | 네이버 클라우드의 Geocoding | 월 300만건 | ⭐⭐⭐⭐⭐ |
| **Google Geocoding** | 구글 지도 Geocoding | 월 40K 요청 | ⭐⭐⭐⭐ |

## 결정
**Kakao Local API**를 기본으로, **Naver Geocoding을 폴백**으로 사용한다.

```js
// src/api/geocoding.js
geocode(address) {
  // 1) Kakao 시도 → 실패 시
  // 2) Naver로 폴백
}
```

## 이유
1. **키 발급이 가장 쉬움** — Kakao Developers 가입만 하면 즉시 발급 (사업자등록증 불필요, 신용카드 등록도 없음). 개인 프로젝트 시작이 5분이면 끝남
2. **무료 tier 넉넉** — 월 300만건 (Naver도 동일하지만 Kakao가 가입 장벽 ↓)
3. **한국 주소 정확도 최고** — 카카오/네이버가 한국 지도를 자체 운영하므로 국내 주소 매칭이 가장 정확
4. **문서가 한글** — 초보가 읽기 편함
5. **키워드 검색 폴백** — 도로명 주소로 못 찾으면 "강남역" 같은 키워드로 재시도 가능

## 트레이드오프

**얻은 것**:
- 가입 → 키 발급 → API 호출까지 5분
- 한국 주소 99% 정확도
- 무료로 시작 (트래픽 작을 때 영원히 무료 가능)

**잃은 것**:
- 해외 주소는 약함 (필요 시 Google로 분기)
- 다른 API 대비 응답 속도 약간 느림 (자체 운영 인프라라)
- 일일 호출량 제한 있음 (대량 트래픽 시 유료)

## 대안 (왜 안 골랐나)

### Naver Cloud Geocoding
- Kakao와 기능/무료 tier는 거의 동일
- **키 발급이 조금 더 번거로움** — Naver Cloud Platform 가입 + 결제 정보 등록 필요
- 폴백으로 같이 쓰고 있음 (Kakao 실패 시 자동 전환)

### Google Geocoding
- **신용카드 등록 필수** — 무료 tier여도 결제 정보 필요
- 무료 tier가 40K로 적음
- 한국 주소 정확도가 Kakao/Naver보다 약간 ↓
- 영문 인터페이스

## 폴백 전략

```js
async function geocode(address) {
  // 1) Kakao 먼저 시도 (가장 잘 맞음)
  if (VITE_KAKAO_REST_API_KEY) {
    try {
      const result = await kakaoGeocode(address);
      if (result) return result;
    } catch (err) {
      console.warn('Kakao 실패, Naver로 폴백:', err);
    }
  }

  // 2) Naver 폴백 (Kakao 실패 시)
  if (VITE_NAVER_CLIENT_ID && VITE_NAVER_CLIENT_SECRET) {
    const result = await naverGeocode(address);
    if (result) return result;
  }

  // 3) 둘 다 실패
  throw new Error('주소를 좌표로 변환할 수 없습니다.');
}
```

이렇게 하면 한 API가 일시적으로 다운되어도 다른 API로 계속 동작.

## 설정 가이드

1. [developers.kakao.com](https://developers.kakao.com) → 앱 생성
2. 제품 설정 → **카카오맵** → 활성화
3. 앱 설정 → 플랫폼 → Web → `http://localhost:5173` 등록
4. 앱 설정 → 일반 → **REST API 키** 복사
5. `.env`: `VITE_KAKAO_REST_API_KEY=...`

## 관련 코드
- `src/api/geocoding.js` — Kakao + Naver 통합 wrapper
- `src/api/client.js` — `base44.integrations.Core.InvokeLLM` 호환 레이어
- `src/components/campaign/CampaignForm.jsx` — 주소 입력 시 자동 호출