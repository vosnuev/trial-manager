# 0009. 지도 라이브러리를 Kakao Maps로 변경 (ADR 0006 대체)

## 상태
✅ 수락 (2026-09-16)
⚠️ **이 결정은 ADR 0006 (OpenStreetMap/react-leaflet)을 대체함**

## 컨텍스트
ADR 0006에서 react-leaflet (OpenStreetMap)을 선택했으나, **실제 사용 결과 사용자 경험이 어색**했음:

- OpenStreetMap의 한국 도로 데이터/POI가 카카오 지도보다 빈약
- 디자인이 해외 스타일 (한국 사용자 친숙도 ↓)
- base44 라이브 앱에서 사용하던 카카오 지도와 다른 시각적 경험
- 한국 주소/장소 검색 시 직관성 ↓

비유: 집 앞 지도를 봤는데 — OpenStreetMap은 외국인 길잡이, Kakao Maps는 동네 아저씨. 둘 다 길은 알려주지만 **설명 방식과 데이터 풍부함이 다름**.

## 고려한 옵션

| 옵션 | 비교 | 결정 |
|------|------|------|
| OpenStreetMap (ADR 0006) | 무료, API 키 불필요, 한국 데이터 빈약 | ❌ |
| **Kakao Maps** | 한국 친숙, 무료 tier 있음, API 키 필요 | ✅ |
| Naver Maps | 한국 데이터 최고, 무료 300만/월, 키 2개 필요 | ⏸️ 보류 |

## 결정
**Kakao Maps (`@react-kakao-maps/sdk`)**로 변경한다.

## 이유
1. **한국 사용자 친숙도** — 네이버 지도와 함께 가장 익숙한 UI/UX
2. **한국 도로/POI 데이터 풍부** — 건물명, 역명, 브랜드명 등 정확
3. **한국어 라벨** — 모든 표기가 한국어
4. **무료 tier 충분** — 일일 호출 제한은 있지만 일반 사용엔 충분
5. **`@react-kakao-maps/sdk` 패키지** — React 통합 잘 되어 있음 (`<Map>`, `<Marker>`, `<Polyline>`)
6. **kakao.maps.LatLng, kakao.maps.Polyline** 등 선언적 API

## 트레이드오프

**얻은 것**:
- 한국 사용자에게 친숙한 지도 UI
- POI 검색 정확도 ↑
- 주소 입력 시 자동완성 가능
- 디자인 한국어 친화

**잃은 것**:
- API 키 발급/관리 필요 (`VITE_KAKAO_JS_KEY`)
- 일일 호출 제한 있음 (대량 트래픽 시 유료)
- OpenStreetMap은 무제한이었음
- React-leaflet 대비 생태계 작음 (예: 일부 플러그인 없음)

## 이전 결정과의 비교

### 왜 OpenStreetMap에서 Kakao로?

ADR 0006을 다시 읽어보면 "API 키 발급이 부담"이라고 적혀 있음. 하지만:
- Kakao Developers 가입은 5분이면 끝남 (사업자등록증 無)
- 무료 tier로 일상에선 충분
- **사용자 경험이 우선** — 무료지만 어색한 지도보다, 키 1개 더 있어도 친숙한 지도가 낫다

### Kakao vs Naver

| 기준 | Kakao | Naver |
|------|------|------|
| 키 발급 | REST API 키 1개 | Client ID + Secret 2개 |
| SDK | `@react-kakao-maps/sdk` | `react-naver-maps` |
| 무료 tier | 일일 제한 | 월 300만건 |
| 디자인 | Kakao 톤 | Naver 톤 |

→ **Kakao가 키 관리 단순 + 더 많은 자료** → Kakao 선택.

## 설정 가이드

### 1) Kakao Developers 설정 (1회)

1. [developers.kakao.com](https://developers.kakao.com) → 로그인
2. **앱 설정 → 플랫폼** → Web 플랫폼 추가
   - 사이트 도메인: `http://localhost:5173` (개발용)
   - 운영 도메인: (배포 후 추가)
3. **제품 설정 → 카카오맵** → 활성화
4. **앱 설정 → 일반** → **JavaScript 키** 복사 (REST API 키와 다름!)

### 2) 환경변수 추가

`.env` (또는 Infisical):
```
VITE_KAKAO_JS_KEY=<JavaScript_키>
```

### 3) 코드 사용

```jsx
import { Map, MapMarker, Polyline } from '@react-kakao-maps/sdk';

<Map center={{ lat: 37.5665, lng: 126.9780 }} level={3}>
  <MapMarker position={{ lat, lng }} />
  <Polyline path={[{lat,lng}, ...]} strokeWeight={4} strokeColor="#f97316" />
</Map>
```

## 마이그레이션 작업

| 파일 | 변경 |
|------|------|
| `src/components/map/CampaignMap.jsx` | react-leaflet → `@react-kakao-maps/sdk` |
| `index.html` | Kakao SDK 스크립트 로드 |
| `package.json` | `@react-kakao-maps/sdk` 추가 |
| `.env.example` | `VITE_KAKAO_JS_KEY` 추가 |
| `README.md` | 지도 섹션 업데이트 |

## 관련 코드
- `src/components/map/CampaignMap.jsx` — 카카오 지도 컴포넌트
- `index.html` — Kakao SDK script tag
- `package.json` — `@react-kakao-maps/sdk` 의존성
- `.env.example` — `VITE_KAKAO_JS_KEY` 키 설명

## 이전 ADR
- **ADR 0006 (OpenStreetMap/react-leaflet)** — 이 결정으로 대체됨. 비교 기록으로 보존.