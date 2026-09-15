# 0006. 지도 라이브러리로 react-leaflet 선택

## 상태
✅ 수락 (2026-09-16)

## 컨텍스트
"지도 보기" 탭에서 체험단 위치를 마커로 표시하고, 방문 동선을 폴리라인으로 그려야 했다.

비유: 도화지(빈 지도) 위에 핀(마커)을 꽂고, 핀 사이를 실선(동선)으로 연결하는 작업.

## 고려한 옵션

| 옵션 | 한 줄 설명 | 무료 tier | 한국 지도 데이터 |
|------|------|------|------|
| **react-leaflet (OpenStreetMap)** | 오픈소스 Leaflet + React | ⭐ 무료 | 🟡 보통 |
| react-naver-maps | 네이버 지도 React wrapper | 🟡 무료 tier 있음 | ⭐⭐⭐⭐⭐ |
| react-kakao-maps | 카카오맵 React wrapper | 🟡 무료 tier 있음 | ⭐⭐⭐⭐⭐ |
| Google Maps (@react-google-maps/api) | 구글 지도 | 🟡 $200 무료 크레딧/월 | ⭐⭐⭐⭐⭐ |
| Mapbox GL | Mapbox 지도 | 🟡 무료 50K 요청/월 | ⭐⭐⭐⭐ |

## 결정
**react-leaflet (OpenStreetMap 타일)**를 선택했다.

## 이유
1. **완전 무료** — API 키 불필요, 호출 제한 없음, 신용카드 등록 불필요
2. **오픈소스** — Leaflet은 10년+ 된 검증된 라이브러리, 생태계 안정
3. **React 통합** — `react-leaflet`은 `<MapContainer>`, `<Marker>`, `<Polyline>` 같은 선언형 API
4. **한국 지도 충분** — OpenStreetMap 한국 데이터가 충분 (단, 네이버/카카오보다 POI 데이터 ↓)
5. **커스터마이징 자유** — 마커 아이콘, 색상, 폴리라인 스타일 모두 CSS/HTML로 직접

## 트레이드오프

**얻은 것**:
- 비용 0 (월 무제한 호출 무료)
- API 키 관리 부담 0
- 외부 서비스 장애 영향 0 (자체 호스팅 가능)
- React와 자연스러운 통합

**잃은 것**:
- POI (관심지점) 데이터가 카카오/네이버보다 빈약 (예: "강남역" 검색 → 네이버/카카오가 풍부)
- 위성 지도/실내 지도 없음 (2D 벡터 타일만)
- 한국 주소 검색 기능은 Geocoding API(Kakao/Naver) 따로 써야 함

## 대안 (왜 안 골랐나)

### react-naver-maps / react-kakao-maps
- 한국 데이터 풍부 (특히 POI, 건물명)
- **하지만**: API 키 발급 + 일일 호출 제한 있음
- 무료 tier 넘어가면 유료
- Leaflet만큼 오픈소스 커뮤니티 크지 않음

### Google Maps
- **신용카드 등록 필수** (무료 tier여도)
- 월 $200 크레딧 초과 시 자동 과금 (위험)
- 한국 데이터는 양호하지만 Leaflet보다 비용/리스크 ↑

### Mapbox
- 디자인이 더 예쁨 (3D, vector tile)
- **무료 50K 로드/월** — 이 앱은 무료로 충분히 가능
- **하지만**: Leaflet 생태계가 더 성숙, 학습 자료 더 많음

## 폴백 전략

만약 추후 Leaflet이 부족하면:

```jsx
// 단순히 MapContainer만 교체
// react-leaflet → react-naver-maps로
<NaverMap lat={lat} lng={lng}>
  <NaverMarker position={[lat, lng]} />
</NaverMap>
```

`CampaignMap.jsx`의 props 인터페이스(`campaigns`, `onRouteChange`)는 그대로 유지 가능 → 컴포넌트만 교체.

## 프로젝트에서의 사용

```jsx
// src/components/map/CampaignMap.jsx
import { MapContainer, TileLayer, Marker, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

<MapContainer center={[37.5665, 126.9780]} zoom={13}>
  <TileLayer
    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
    attribution='&copy; OpenStreetMap'
  />
  {campaigns.map(c => (
    <Marker key={c.id} position={[c.latitude, c.longitude]}>
      <Popup>{c.name}</Popup>
    </Marker>
  ))}
  {showRoute && (
    <Polyline positions={routePositions} color="#f97316" />
  )}
</MapContainer>
```

## 설정 가이드

```bash
npm install leaflet react-leaflet
```

```css
/* src/index.css */
@import 'leaflet/dist/leaflet.css';
```

## Leaflet 아이콘 깨짐 해결

Leaflet의 기본 마커 아이콘이 번들러에서 경로가 깨짐. 해결:

```js
import L from 'leaflet';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl, shadowUrl });
```

또는 커스텀 아이콘 (이 프로젝트는 카테고리별 색상/이모지 마커 사용).

## 관련 코드
- `src/components/map/CampaignMap.jsx` — Leaflet 지도 + 마커 + 동선 폴리라인
- `src/index.css` — Leaflet CSS import