# 체험단 매니저 (Campaign Manager)

체험단 캠페인을 등록·관리하고, 스케줄을 달력으로 확인하고, 지도로 방문 동선을 계획할 수 있는 웹 앱입니다. Base44 플랫폼 기반으로 빌드되었으며 React + Tailwind CSS + Vite 스택을 사용합니다.

---

## 1. 개요

- **앱 이름:** 체험단 매니저
- **플랫폼:** Base44 (https://app-9a20c446.base44.app)
- **목적:** 체험단 정보 등록 · 리뷰 마감일 관리 · 방문 스케줄 확인 · 지도 기반 동선 계획
- **주요 사용자:** 체험단 리뷰어 / 블로거

---

## 2. 기술 스택

| 구분 | 기술 |
|------|------|
| 프론트엔드 | React 18, Vite |
| 스타일링 | Tailwind CSS, shadcn/ui (Radix UI) |
| 아이콘 | lucide-react |
| 날짜 처리 | date-fns (한국어 locale) |
| 상태 관리 | @tanstack/react-query |
| 드래그앤드롭 | @hello-pangea/dnd |
| 지도 | react-leaflet, leaflet |
| 차트 | recharts |
| 마크다운 | react-markdown |
| 백엔드 | Base44 (엔티티, 인증, 통합, 호스팅) |

---

## 3. 주요 기능

### 3.1 체험단 관리 (Campaigns 탭)
- 체험단 등록 / 수정 / 삭제
- **링크 자동 입력:** 체험단 링크를 붙여넣으면 n8n webhook으로 메타데이터(이름, 카테고리, 마감일, 서비스, 주소) 자동 추출
- **근처 역 태그:** 역 이름 입력 후 쉼표(,) 또는 Enter로 태그 추가
  - 숫자(1~9) 입력 시 자동으로 해당 호선 색상 선택 (예: `2` → 2호선 초록)
  - 지하철 호선 색상 팔레트 제공 (1~9호선 공식 색상)
- **체험 가능 요일:** 평일/주말 일괄 선택 체크박스 + 개별 요일 토글
  - 평일 체크 시 월~금 자동 선택, 개별 해제 가능
- **시간 입력 자동 포맷팅:** `1630` 입력 → `16:30` 자동 변환
- **업체 전화번호:** 자유 텍스트 입력 (형식 제한 없음)
- **사진 업로드:** 다중 이미지 업로드 (UploadPublicFile 통합)
- 정렬: 리뷰 마감일순 / 체험단 목록순 / 지역별순
- 검색: 이름, 방문 주소, 제공 서비스 기준

### 3.2 스케줄 (Schedule 탭)
- 월간 달력 (`MonthlyCalendar`)
- 날짜 클릭 시 해당 날짜의 체험단 목록 표시
- 체험확정 날짜가 있으면 그 날짜에만 표시
- 확정 날짜가 없으면 체험 가능 요일 + 리뷰 마감일 내에서 표시

### 3.3 지도 (Map 탭)
- Leaflet 기반 지도에 체험단 위치 마커 표시
- 주소 입력 시 LLM으로 위도/경도 자동 추출
- **동선 계획:** 드래그앤드롭으로 방문 순서 조정
- 동선 보기 토글 시 마커 간 폴리라인 표시
- 카테고리별 커스텀 마커 아이콘 (음식, 카페, 여가, 뷰티)

### 3.4 체험단 상세
- 모달 형태의 상세 보기 (`CampaignDetail`)
- 이미지, 마감일, 확정 날짜, 가능 시간, 주소, 근처 역, 연락처, 제공 서비스, 안내사항 표시
- 네이버 지도 / 체험단 링크 외부 연결

### 3.5 AI 어시스턴트 연동 (MCP)
- OAuth 기반 MCP 서버 (`base44/mcp/config.json`)
- ChatGPT, Claude, Cursor 등 AI 클라이언트에서 앱 데이터 접근 가능
- `/oauth/consent` 동의 페이지에서 사용자 인증 처리

---

## 4. 프로젝트 구조

```
├── src/
│   ├── App.jsx                          # 라우터 + 인증 게이트 + MCP 동의 라우트
│   ├── pages.config.js                  # 페이지 설정 (Home)
│   ├── pages/
│   │   ├── Home.jsx                     # 메인 페이지 (탭 네비게이션)
│   │   └── OAuthConsent.jsx             # MCP OAuth 동의 페이지
│   ├── components/
│   │   ├── campaign/
│   │   │   ├── CampaignForm.jsx          # 체험단 등록/수정 폼
│   │   │   ├── CampaignCard.jsx          # 체험단 목록 카드
│   │   │   ├── CampaignDetail.jsx        # 체험단 상세 모달
│   │   │   └── TimeRecommendation.jsx    # AI 추천 시간 다이얼로그
│   │   ├── schedule/
│   │   │   ├── MonthlyCalendar.jsx       # 월간 달력
│   │   │   └── WeeklySchedule.jsx        # 주간 스케줄 (블록 시간)
│   │   ├── map/
│   │   │   └── CampaignMap.jsx           # 지도 + 동선 계획
│   │   └── ui/                           # shadcn/ui 컴포넌트
│   ├── Layout.jsx                       # 레이아웃 래퍼
│   └── api/
│       └── base44Client.js              # Base44 SDK 클라이언트
├── base44/
│   ├── entities/
│   │   ├── Campaign.json                 # 체험단 엔티티 스키마
│   │   └── BlockedTime.json             # 차단 시간 엔티티 스키마
│   └── mcp/
│       └── config.json                  # MCP 서버 설정 (OAuth)
└── index.html                            # HTML 엔트리
```

---

## 5. 데이터 모델 (엔티티)

### 5.1 Campaign (체험단)

| 필드 | 타입 | 설명 |
|------|------|------|
| `name` | string (필수) | 체험단 이름 |
| `platform` | string | 체험단 플랫폼 (리뷰노트, 디너의 여왕 등) |
| `review_deadline` | date | 리뷰 마감일 |
| `provided_service` | string | 제공 서비스/물품 |
| `visit_address` | string | 방문 주소 |
| `nearby_stations` | array<{text, color}> | 근처 역 (텍스트 + 색상) |
| `map_url` | string | 네이버 지도 URL |
| `latitude` | number | 위도 (LLM 자동 추출) |
| `longitude` | number | 경도 (LLM 자동 추출) |
| `available_days` | array<enum> | 체험 가능 요일 (일~토) |
| `available_time_start` | string | 체험 가능 시작 시간 (HH:mm) |
| `available_time_end` | string | 체험 가능 종료 시간 (HH:mm) |
| `same_day_reservation` | boolean | 당일 예약 및 방문 여부 |
| `scheduled_date` | date | 체험 확정 날짜 |
| `scheduled_time` | string | 체험 확정 시간 |
| `visited` | boolean | 방문 여부 |
| `notes` | string | 예약 시 주의사항 |
| `additional_notes` | string | 추가 안내사항 |
| `campaign_link` | string | 체험단 링크 |
| `keywords` | array<string> | 키워드 |
| `images` | array<string> | 체험단 사진 URL |
| `review_completed` | boolean | 리뷰 등록 완료 여부 |
| `contact` | string | 업체 전화번호 |
| `status` | enum | 진행 상태 (대기중/예약완료/체험완료/리뷰완료) |

### 5.2 BlockedTime (차단 시간)

| 필드 | 타입 | 설명 |
|------|------|------|
| `day_of_week` | enum (필수) | 요일 (일~토) |
| `start_time` | string (필수) | 시작 시간 (HH:mm) |
| `end_time` | string (필수) | 종료 시간 (HH:mm) |
| `title` | string | 일정 제목 |
| `color` | string | 블록 색상 |

### 5.3 User (내장)
- Base44 플랫폼 내장 엔티티 (id, email, full_name, role)
- 사용자 초대는 `base44.users.inviteUser(email, role)` 사용

---

## 6. 페이지 & 라우팅

| 경로 | 컴포넌트 | 설명 |
|------|----------|------|
| `/` | Home | 메인 페이지 (체험단/스케줄/지도 탭) |
| `/oauth/consent` | OAuthConsent | MCP OAuth 동의 페이지 (인증 게이트 외부) |

- `src/App.jsx`의 `AuthenticatedApp`에서 인증 처리
- `/oauth/consent` 경로는 인증 게이트 이전에 렌더링되어 미인증 사용자도 접근 가능 (동의 페이지가 자체적으로 로그인 리다이렉트 처리)

---

## 7. 통합 (Integrations)

### 7.1 Core.InvokeLLM
- 주소 → 위도/경도 변환에 사용
- 모델: 자동 (gemini_3_flash / gemini_3_1_pro 시 웹 검색 가능)

### 7.2 Core.UploadPublicFile
- 체험단 사진 업로드 → 영구 공개 URL 반환

### 7.3 외부 Webhook (n8n)
- 체험단 링크 자동 입력 기능에서 사용
- `POST` to n8n webhook URL → 메타데이터 추출 (이름, 카테고리, 마감일, 서비스, 주소)

---

## 8. MCP 서버 설정

```json
// base44/mcp/config.json
{
  "auth": "oauth"
}
```

- **인증 방식:** OAuth (사용자 로그인 필요)
- **노출 범위:** 모든 엔티티(Campaign, BlockedTime)와 에이전트가 자동 노출
  - 각 엔티티의 query/create/update/delete 도구 자동 생성
- **동의 페이지:** `/oauth/consent` (OAuthConsent 컴포넌트)
- **활성화:** 앱 퍼블리시 후 `/api/mcp` 엔드포인트에서 서비스
- **클라이언트 연결:** MCP 페이지에서 엔드포인트 URL 확인 후 Claude/ChatGPT/Cursor에 등록

---

## 9. 핵심 UX 디테일

### 9.1 체험단 카드 (CampaignCard)
- 제목 왼쪽에 근처 역 색상 막대 표시 (최대 3개)
- 제목 아래 제공 서비스 표시
- 마감일 옆에 근처 역 해시태그 배지 (3글자로 제한하여 표시)
- 호버 시 수정/삭제 버튼 노출

### 9.2 폼 입력 편의 기능
- **시간 자동 포맷:** `1630` → `16:30`
- **역 색상 자동 선택:** 숫자 입력 시 해당 호선 색상
- **평일/주말 일괄 선택:** 체크박스로 월~금 / 토일 일괄 선택
- **요일 순서:** 일→월→화→수→목→금→토 일관성 있게 표시

### 9.3 달력
- 체험 확정 날짜가 있으면 해당 날짜에만 표시
- 확정 날짜가 없으면 체험 가능 요일 + 마감일 내에서 표시
- 오늘 날짜 오렌지색 강조

---

## 10. 개발 가이드

### 10.1 새 체험단 추가 플로우
1. Home의 "체험단 추가" 버튼 클릭 → Dialog 열림
2. CampaignForm에서 데이터 입력
3. 제출 시 `base44.entities.Campaign.create()` 호출
4. 주소 있으면 LLM으로 위도/경도 추출 후 함께 저장
5. react-query 캐시 무효화 → 목록 갱신

### 10.2 엔티티 조작 (SDK)
```js
import { base44 } from '@/api/base44Client';

// 목록 조회
const campaigns = await base44.entities.Campaign.list();

// 필터
const pending = await base44.entities.Campaign.filter({ status: '대기중' });

// 생성
await base44.entities.Campaign.create({ name: '새 체험단' });

// 수정
await base44.entities.Campaign.update(id, { status: '예약완료' });

// 삭제
await base44.entities.Campaign.delete(id);
```

### 10.3 실시간 구독
```js
useEffect(() => {
  const unsubscribe = base44.entities.Campaign.subscribe((event) => {
    // event: { id, type: 'create'|'update'|'delete', data }
  });
  return unsubscribe;
}, []);
```

---

## 11. 퍼블리시 & 배포

- 앱 퍼블리시: Base44 대시보드에서 수행
- MCP 서버 활성화: 퍼블리시 후 `/api/mcp` 엔드포인트 활성화
- 커스텀 도메인: 대시보드 Domains 페이지에서 연결
- GitHub 동기화: 대시보드 Integrations 페이지에서 2-way repo sync 설정

---

## 12. 향후 개선 방향

- [ ] AI 추천 시간 기능 활성화 (TimeRecommendation 컴포넌트 연결)
- [ ] 주간 스케줄(WeeklySchedule) BlockedTime 엔티티 연동
- [ ] 리뷰 작성 상태 관리 고도화
- [ ] 푸시 알림 (마감일 임박 알림)
- [ ] 체험단 통계 대보드