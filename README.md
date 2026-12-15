# 체험단 매니저 (Campaign Manager)

체험단 캠페인을 등록·관리하고, 스케줄을로 달력으로 확인하고, 지도로 방문 동선을 계획할 수 있는 웹 앱입니다.

**v1.0**: Base44 플랫폼 기반 (라이브 앱: https://app-9a20c446.base44.app)
**v2.0**: 자체 호스팅 (GitHub + Supabase + Vercel) ← 현재 상태

---

## 🎯 기술 스택 (v2.0 — 자체 호스팅)

| 구분 | 기술 | 선택 이유 |
|------|------|------|
| 프론트엔드 | React 18 + Vite | 빠른 HMR, 가벼운 번들 |
| UI | Tailwind CSS + shadcn/ui (Radix UI) | 자유로운 커스터마이징, 접근성 |
| 상태 관리 | @tanstack/react-query | 서버 상태 캐싱, 재검증 |
| 지도 | **react-kakao-maps-sdk** (Kakao Maps) | 한국 친숙 UI, 무료 tier, POI 풍부 |
| 백엔드 | **Supabase** (PostgreSQL) | 관계형 DB + 인증 + 스토리지 + 실시간을 한 번에 |
| Geocoding | **Kakao Local API** (Naver 폴백) | 한국 주소 정확도 최고, 무료 300만건/월 |
| 접근 제어 | Vercel 서버리스 DB 프록시 + `X-Trial-Token` | 개인용 앱이라 로그인 없이, 프록시가 토큰이 맞는 요청만 비밀 키로 Supabase에 전달 |

> 🔐 **배포 시 필수**: Vercel 환경변수 `TRIAL_API_TOKEN`을 설정해야 `/api/db/*`가 동작합니다 (없으면 503). 브라우저는 처음 401을 받으면 이 토큰을 한 번 입력받아 그 기기에 저장합니다. 토큰은 추측할 수 없는 무작위 값(32자 이상, 예: `openssl rand -base64 32`)이어야 하며 32자 미만이면 503입니다. 로컬(맥)에서는 Vite 프록시가 로컬 토큰을 붙이고, 브라우저 토큰 입력은 꺼집니다. 테스트: `npm test`. Supabase Auth 코드(`AuthContext`)와 RLS 정책은 남아 있지만, 현재 데이터 경로는 프록시를 거치므로 RLS가 아니라 이 토큰으로 보호됩니다.
| 비밀 관리 | [Infisical](https://infisical.com) (MIT 오픈소스) | 무료 tier, 감사 로그, Vercel 통합 |
| 호스팅 | Vercel / Netlify | GitHub 연동 자동 배포, 무료 |

---

## ⚙️ 시작하기

### 0) Infisical 설정 (환경변수 관리)

> 📋 **왜 Infisical인가?** — 자세한 비교/이유: [`docs/decisions/0008-infisical-for-secrets.md`](docs/decisions/0008-infisical-for-secrets.md)

1. [infisical.com](https://infisical.com) → 무료 가입
2. 새 프로젝트 생성: `trial-manager`
3. Environment `dev` 생성 (기본값)
4. 각 secret 추가:

   | Key | 어디서 받나 |
   |-----|------------|
   | `VITE_SUPABASE_URL` | 아래 1단계 |
   | `VITE_SUPABASE_ANON_KEY` | 아래 1단계 |
   | `VITE_KAKAO_REST_API_KEY` | 아래 2단계 |

5. **CLI 설치 (macOS)**:
   ```bash
   brew install infisical/get/infisical
   infisical login
   ```
6. **프로젝트 연결**:
   ```bash
   infisical init  # 현재 디렉토리에 .infisical.json 생성
   # 또는:
   infisical link --project <PROJECT_ID> --env dev
   ```

7. **로컬 실행** (`.env` 파일 없이):
   ```bash
   npm install
   npm run dev  # 자동으로 infisical run -- vite 실행됨
   ```

> ⚠️ `.env` 파일을 GitHub에 절대 푸시하지 마세요. `.gitignore`에 포함됨.

### 1) Supabase 설정

1. [supabase.com](https://supabase.com) 접속 → 프로젝트 생성
2. SQL Editor 열기
3. `supabase/migrations/001_initial_schema.sql` 내용 붙여넣기 → Run
4. Project Settings → API:
   - **Project URL** 복사
   - **anon public** key 복사
5. Storage → New bucket → 이름: `public-files`, Public 체크

### 2) Kakao Developers 설정

1. [developers.kakao.com](https://developers.kakao.com) → 앱 생성
2. 앱 설정 → 플랫폼 → Web 플랫폼 추가 → `http://localhost:5173` 등록
3. 제품 설정 → 카카오맵 → 활성화
4. 앱 설정 → 일반 → **REST API 키** 복사

### 3) 환경 변수 설정

```bash
cp .env.example .env
```

`.env` 파일에 위에서 받은 값 채우기:

```env
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhb...
VITE_KAKAO_REST_API_KEY=abc123...
```

### 4) 로컬 실행

```bash
npm install
npm run dev
```

`http://localhost:5173`에서 동작합니다.

---

## 📁 프로젝트 구조

```
trial-manager/
├── README.md, PROJECT.md
├── package.json, vite.config.js, tailwind.config.js, postcss.config.js, jsconfig.json
├── .env.example                            # 환경 변수 템플릿
├── index.html
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql          # DB 스키마 + RLS 정책
└── src/
    ├── main.jsx                            # React 진입점
    ├── App.jsx                             # 라우터 + AuthProvider
    ├── index.css                           # Tailwind + Leaflet
    ├── pages.config.js
    ├── Layout.jsx
    ├── pages/
    │   └── Home.jsx                        # 메인 (체험단/스케줄/지도 탭)
    ├── api/
    │   ├── supabaseClient.js               # Supabase 클라이언트
    │   ├── geocoding.js                    # Kakao/Naver Geocoding
    │   ├── client.js                       # base44 호환 wrapper
    │   └── entities/
    │       ├── campaigns.js                # Campaign CRUD + Realtime
    │       ├── blockedTimes.js             # BlockedTime CRUD + Realtime
    │       └── index.js
    ├── lib/
    │   ├── utils.js                       # cn(), 날짜 포맷, createPageUrl
    │   ├── query-client.js                # TanStack Query 클라이언트
    │   ├── AuthContext.jsx                # Supabase Auth context
    │   └── PageNotFound.jsx
    └── components/
        ├── UserNotRegisteredError.jsx
        ├── campaign/                      # Form/Card/Detail (v1과 동일)
        ├── schedule/                      # MonthlyCalendar (v1과 동일)
        ├── map/                           # CampaignMap (v1과 동일)
        └── ui/                            # shadcn 컴포넌트 직접 추가 (예정)
```

---

## 🔌 마이그레이션 (base44 → 자체 호스팅)

### 데이터 이전

base44 → Supabase 이전은 **사용자가 직접 데이터 추출 → INSERT** 방식:

1. base44 빌더에서 기존 데이터 JSON으로 추출 (예: 체험단 1건)
2. Supabase Table Editor에서 INSERT 또는 SQL Editor에서:

```sql
insert into public.campaigns (user_id, name, platform, ...) values (...);
```

### 인증 사용자

- 새 사용자 = Supabase Auth 가입 필요 (이메일 매직링크 또는 OAuth)
- 기존 base44 사용자는 **재가입 필요**

---

## 🚀 배포

### Vercel (추천)

1. [vercel.com](https://vercel.com) → GitHub 계정 연결
2. 레포 import → Framework: Vite 자동 인식
3. Environment Variables에 `.env` 값 추가
4. Deploy

### Netlify

1. [netlify.com](https://netlify.com) → GitHub 연결
2. Build: `npm run build`, Publish: `dist`
3. Environment Variables 설정
4. Deploy

---

## 📜 라이선스

소유권은 원작자에게 있습니다.