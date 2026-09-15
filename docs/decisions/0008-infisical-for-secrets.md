# 0008. 환경변수 관리로 Infisical 선택

## 상태
✅ 수락 (2026-09-16)

## 컨텍스트
`.env` 파일을 직접 관리하면:
- GitHub에 푸시하면 안 되는 secret이 노출 위험
- 팀원 공유가 어려움 (DM으로 파일 전달해야 함)
- 로컬/CI/배포 환경마다 중복 관리
- 누가 언제 어떤 값을 바꿨는지 추적 불가

**비밀 관리 도구 (Secrets Manager)** 가 필요했다.

비유: `.env` 파일을 **책상 위 포스트잇**에 적어두는 것. Infisical은 **잠금장치가 있는 금고** — 팀원 모두 접근 가능하지만, 누가 뭘 봤는지 기록되고, 변경 이력도 남음.

## 고려한 옵션

| 옵션 | 라이선스 | 무료 tier | Self-host | SDK 언어 |
|------|------|------|------|------|
| **Infisical** | MIT (오픈소스) | ⭐ Free 있음 | ✅ | Node/Python/Go/Java/.NET/Rust |
| Doppler | Proprietary | ⭐ Personal 무료 | ❌ Cloud only | REST API |
| HashiCorp Vault | BSL (소스 가용) | ⭐ OSS 무료 (운영 부담 큼) | ✅ | 모든 주요 언어 |
| 1Password CLI | Proprietary | 🟡 $8/user/월 | ❌ | CLI |
| SOPS (Mozilla) | MPL 2.0 | ⭐ 완전 무료 | ✅ (직접 암호화) | CLI + Go |

## 결정
**Infisical**을 선택했다.

## 이유
1. **MIT 오픈소스** — vendor lock-in 없음. 나중에 self-host로 이전 가능 (회사 내부 정책상 외부 금지 시)
2. **무료 tier로 충분** — Free tier에서 1 프로젝트, 1 사용자, secret 무제한
3. **CLI 단순** — `infisical run -- npm run dev` 한 줄로 환경변수 주입. .env 파일 불필요
4. **다중 환경 (dev/staging/prod)** — 같은 프로젝트에서 환경별로 secret 분리
5. **감사 로그** — 누가 언제 어떤 secret 접근/변경했는지 추적
6. **Vercel/Netlify 통합** — 배포 플랫폼에 자동 동기화 (한 곳에서 변경 → 모든 곳에 반영)
7. **암호화** — AES-256-GCM, E2E 암호화 옵션
8. **한국 자료 있음** — 활발한 한국어 커뮤니티

## 트레이드오프

**얻은 것**:
- GitHub에 secret 노출 위험 0 (.env 파일 안 푸시)
- 팀원 공유 쉬움 (초대만 하면 됨)
- 환경별(개발/프로덕션) 다른 값 사용 쉬움
- 변경 이력 자동 추적
- 로컬/CI/배포 모두 같은 워크플로우

**잃은 것**:
- 외부 서비스 의존 (Infisical 다운 → 빌드/배포 실패)
- 무료 tier는 1 사용자 (팀 늘리면 Pro $6/user/월)
- 약간의 학습 곡선 (CLI 설치, 로그인, 프로젝트 연결)

## 대안 (왜 안 골랐나)

### Doppler
- **Cloud only** — self-host 불가. 우리 secret이 Doppler 인프라에 저장됨
- 자체 호스팅 선호 시 부적합
- 기능은 Infisical과 비슷하지만 오픈소스 철학 ↓

### HashiCorp Vault
- **가장 강력하지만 가장 복잡** — unsealing, HA 구성, storage backend 등 운영 부담
- 작은 앱에는 오버킬 (Dynamic secrets, PKI 등 우리에게 필요 없는 기능 많음)
- 학습 곡선 ↑ (Vault 정책 문법, 인증 방식 등)
- **대신 Infisical도 dynamic secrets 지원** (DB credential 자동 생성)

### 1Password CLI
- 비밀번호 매니저의 확장 — UI는 익숙하지만 secret 관리 전용 도구는 아님
- 유료 ($8/user/월)
- CLI inject는 편하지만 audit log/VCS 통합 약함

### SOPS (Mozilla)
- **가장 단순** — YAML/JSON/ENV 파일을 KMS/PGP로 암호화
- Git에 암호화된 파일 푸시 → 클라이언트에서 복호화
- **하지만**: 매번 푸시 시점에 암호화 필요. 키 회전 어려움
- 팀 워크플로우에 잘 안 맞음 (Infisical은 UI로 즉시 변경)

## 어떻게 작동하나?

```
┌─────────────────────────────────────────┐
│  Infisical Cloud (또는 Self-hosted)     │
│  ┌─────────────────────────────────┐   │
│  │  Project: trial-manager          │   │
│  │  ├── dev environment            │   │
│  │  │   └── VITE_SUPABASE_URL      │   │
│  │  │   └── VITE_SUPABASE_ANON_KEY │   │
│  │  │   └── VITE_KAKAO_REST_KEY    │   │
│  │  ├── staging environment        │   │
│  │  └── prod environment           │   │
│  └─────────────────────────────────┘   │
└─────────────────────────────────────────┘
              ▲       ▲       ▲
              │       │       │
        ┌─────┘  ┌────┘  ┌────┘
        │        │       │
   Local dev  CI/CD   Vercel
```

1. **Infisical 대시보드**에서 secret 저장 (개발 환경별 분리)
2. **로컬 개발**: `infisical run -- npm run dev` → CLI가 환경변수 주입
3. **CI/CD (GitHub Actions)**: `infisical run -- npm run build` → 빌드 시 환경변수 주입
4. **Vercel 배포**: Infisical ↔ Vercel 통합 또는 환경변수 동기화

## 설정 가이드

상세: `README.md` → "시작하기 → 0) Infisical 설정"

### 1) Infisical 계정 생성

1. [infisical.com](https://infisical.com) → Sign Up
2. 이메일 인증 후 대시보드 진입

### 2) 프로젝트 생성

1. Projects → **New Project** → 이름: `trial-manager`
2. Environment: `dev`, `prod` 생성 (기본 `dev`는 있음)
3. 각 환경에 secret 추가:

| Key | dev 값 | prod 값 |
|-----|--------|---------|
| `VITE_SUPABASE_URL` | Supabase dev project URL | Supabase prod project URL |
| `VITE_SUPABASE_ANON_KEY` | dev anon key | prod anon key |
| `VITE_KAKAO_REST_API_KEY` | 카카오 REST 키 (공용) | (같은 값 또는 prod 키) |

### 3) CLI 설치 (macOS)

```bash
brew install infisical/get/infisical

# 로그인
infisical login

# 프로젝트 연결
infisical init  # 현재 디렉토리에 .infisical.json 생성
# 또는 명시적:
infisical link --project <project-id> --env dev
```

### 4) 로컬 개발

`.env` 파일 **없이** 직접 실행:

```bash
# CLI가 환경변수 자동 주입
infisical run -- npm run dev
```

### 5) package.json scripts 업데이트

```json
{
  "scripts": {
    "dev": "infisical run -- vite",
    "build": "infisical run -- vite build",
    "build:no-secrets": "vite build"
  }
}
```

> `build:no-secrets`는 CI에서 Infisical 인증 없이 빌드할 때 사용 (테스트용).

### 6) Vercel / GitHub Actions 통합

**Vercel**:
1. Vercel 대시보드 → Project → Settings → Integrations → **Infisical** 추가
2. 연결할 프로젝트 + 환경 선택 → 자동 동기화

**GitHub Actions**:
```yaml
- name: Build with Infisical
  run: infisical run --project ${{ secrets.INFISICAL_PROJECT_ID }} --env prod -- npm run build
```

## 보안 주의사항

⚠️ **`VITE_*` 접두사 = 클라이언트 번들에 포함됨**
- Vite는 `import.meta.env.VITE_*` 변수를 클라이언트 JS 번들에 하드코딩
- 따라서 **민감한 키 (service_role, DB 비밀번호)는 절대 `VITE_` 접두사 사용 금지**
- 이 앱은 anon key + Kakao REST key만 사용 → 모두 public 등급 → OK

민감한 키가 필요해지면:
- Supabase service_role key → 서버리스 함수(Edge Function)에서만 사용
- 또는 별도 Node.js 백엔드 구축

## 관련 도구
- Infisical Cloud: https://app.infisical.com
- Infisical CLI: https://infisical.com/docs/cli/overview
- Self-host (Docker): https://infisical.com/docs/self-hosting/overview

## 관련 코드
- `.env.example` — 환경변수 키 목록 (값은 비어있음)
- `package.json` — scripts에 `infisical run --` 추가
- `infisical.json` — CLI가 인식하는 프로젝트 설정 (자동 생성)