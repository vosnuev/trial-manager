# 체험단 매니저 (Campaign Manager)

체험단 캠페인을 등록·관리하고, 스케줄을 달력으로 확인하고, 지도로 방문 동선을 계획할 수 있는 웹 앱입니다.

- **라이브 앱:** https://app-9a20c446.base44.app
- **플랫폼:** Base44
- **앱 ID:** `6940100ccb0949c59a20c446`

---

## ⚠️ 이 레포지토리의 정체

이 레포지토리는 두 가지로 구성돼 있습니다:

1. **`assets/`** — Base44에서 호스팅되는 빌드된 결과물(HTML / CSS / JS 번들)을 그대로 저장한 정적 사이트 백업입니다. 실제 앱이 동작하는 데 필요한 파일이 들어 있지만, 원본 소스코드(변수명, 들여쓰기, 주석)가 보존되지 않은 **minified** 상태입니다.
2. **`PROJECT.md`** — 프로젝트의 기능 명세, 기술 스택, 엔티티 스키마, 라우팅, UX 디테일을 정리한 문서입니다.

**원본 소스코드는 포함되어 있지 않습니다.** Base44 빌더는 Builder 플랜($40/월) 이상에서만 프로젝트 코드를 ZIP으로 export하거나 GitHub 2-way sync를 지원합니다. 무료/Starter 플랜에서는 빌더의 Code 뷰에서 직접 파일을 복사해야 합니다.

---

## 디렉토리 구조

```
trial-manager/
├── README.md           # 이 파일
├── PROJECT.md          # 프로젝트 명세 (기능, 엔티티 스키마, 라우팅 등)
├── index.html          # 빌드된 HTML 엔트리 (SPA shell)
├── assets/
│   ├── index-JIjpQAQv.js    # 빌드된 JS 번들 (~770KB, minified)
│   └── index-Di372Gjf.css   # 빌드된 CSS 번들 (~83KB)
└── manifest.json       # PWA 매니페스트 (빈 파일로 제공됨)
```

---

## 기술 스택 (요약)

| 구분 | 기술 |
|------|------|
| 프론트엔드 | React 18, Vite |
| 스타일링 | Tailwind CSS, shadcn/ui |
| 상태 관리 | @tanstack/react-query |
| 지도 | react-leaflet |
| 드래그앤드롭 | @hello-pangea/dnd |
| 백엔드 | Base44 (entities, auth, integrations) |

자세한 내용은 `PROJECT.md`를 참조하세요.

---

## 백엔드

- **Base44 백엔드:** `https://app.base44.com` (앱 ID `6940100ccb0949c59a20c446`)
- **Supabase 스토리지:** `https://qtrypzzcjebvfcihiynt.supabase.co` (이미지 / 로고)
- **인증:** Base44 OAuth
- **데이터베이스:** Base44 entities (Campaign, BlockedTime, User)
- **MCP 서버:** `/api/mcp` (OAuth 인증, AI 클라이언트 연동용)

---

## 라이브 앱 동작 확인

빌드된 결과물만으로도 `index.html`을 직접 서빙하면 화면을 볼 수 있습니다. 단, base44 백엔드 인증·API 호출이 필요하므로 정상 동작은 라이브 앱(https://app-9a20c446.base44.app)을 통해 확인해야 합니다.

---

## 원본 소스코드가 필요하다면

1. **Base44 빌더에 로그인** → 프로젝트 선택
2. 우상단 `>_` 아이콘 클릭
3. **Export project as ZIP** 선택 → 다운로드
4. ZIP 압축 해제 후 `src/`, `base44/`, `package.json`, `vite.config.js` 등이 들어 있음
6. GitHub에 푸시 (또는 Base44의 GitHub 2-way sync 사용)

---

## 라이선스

소유권은 원작자에게 있습니다.