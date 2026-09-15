# 체험단 매니저 (Campaign Manager)

체험단 캠페인을 등록·관리하고, 스케줄을로 달력으로 확인하고, 지도로 방문 동선을 계획할 수 있는 웹 앱입니다.

- **라이브 앱:** https://app-9a20c446.base44.app
- **플랫폼:** Base44 (앱 ID `6940100ccb0949c59a20c446`)

---

## ⚠️ 중요: Base44 빌더 환경 전용

이 레포지토리의 소스코드는 **Base44 빌더에서 작성된 것**입니다. 다음 이유로 **Base44 플랫폼 안에서만 동작**합니다:

1. **`@base44/sdk` 의존성** — 백엔드 인증, 엔티티 CRUD, 통합 호출
2. **base44 빌더가 주입하는 모듈** (`@/lib/query-client`, `AuthContext`, `VisualEditAgent`, `NavigationTracker`, `app-params`, `PageNotFound` 등)
3. **`@/components/ui/*`** — base44가 제공하는 shadcn 컴포넌트 빌드
4. **Vite 플러그인** — `@base44/vite-plugin`이 빌드 시 앱 ID/백엔드 URL 주입

즉, **`npm install` + `npm run dev`로 로컬에서 실행하려면** base44 빌더의 추가 의존성과 환경 변수가 필요해요. **소스 코드 자체는 GitHub에서 읽고 리뷰할 수 있습니다.**

---

## 📁 프로젝트 구조

```
trial-manager/
├── README.md
├── PROJECT.md                       # 프로젝트 명세
├── package.json                    # npm 의존성
├── index.html                      # 빌드된 SPA 엔트리
├── manifest.json                   # PWA 매니페스트
├── assets/                         # 빌드된 정적 자산 (JS 번들 770KB)
│   ├── index-JIjpQAQv.js
│   └── index-Di372Gjf.css
└── src/
    ├── App.jsx                     # 라우터 + 인증 게이트
    ├── Layout.jsx                  # 레이아웃 래퍼
    ├── pages.config.js             # 페이지 라우트 설정
    ├── pages/
    │   └── Home.jsx                # 메인 페이지 (탭: 체험단/스케줄/지도)
    ├── api/
    │   └── base44Client.js         # Base44 SDK 클라이언트
    ├── components/
    │   ├── campaign/
    │   │   ├── CampaignForm.jsx    # 체험단 등록/수정 폼
    │   │   ├── CampaignCard.jsx    # 체험단 카드
    │   │   └── CampaignDetail.jsx  # 상세 모달
    │   ├── schedule/
    │   │   └── MonthlyCalendar.jsx # 월간 달력
    │   └── map/
    │       └── CampaignMap.jsx     # 지도 + 동선 계획
    └── (lib/, components/ui/ 등 base44 표준 모듈은 빌더가 관리)
└── base44/
    └── entities/
        └── Campaign.json           # 체험단 엔티티 스키마
```

---

## 🛠️ 기술 스택

| 구분 | 기술 |
|------|------|
| 프론트엔드 | React 18 + Vite |
| UI | Tailwind CSS, shadcn/ui (Radix UI) |
| 상태 | @tanstack/react-query |
| 지도 | react-leaflet, leaflet |
| 드래그앤드롭 | @hello-pangea/dnd |
| 날짜 | date-fns (한국어 locale) |
| 백엔드 | Base44 (entities, auth, integrations, hosting) |

자세한 내용은 `PROJECT.md` 참조.

---

## 🔌 백엔드 연동

- **Base44 백엔드:** `https://app.base44.com` (앱 ID `6940100ccb0949c59a20c446`)
- **Supabase 스토리지:** 이미지 업로드/호스팅
- **인증:** Base44 OAuth (Google, Apple, GitHub, Email)
- **데이터베이스:** Base44 entities (`Campaign`, `BlockedTime`, `User`)
- **LLM 통합:** `Core.InvokeLLM` (주소 → 좌표 변환)
- **n8n 웹훅:** 체험단 링크 자동 메타데이터 추출

---

## 🌐 라이브 앱

빌드된 정적 결과물만으로도 `index.html`을 직접 서빙하면 화면을 볼 수 있지만, base44 백엔드 인증/엔티티 호출이 필요하므로 **라이브 앱** (https://app-9a20c446.base44.app)을 통해 정상 동작을 확인하세요.

---

## 📜 라이선스

소유권은 원작자에게 있습니다.