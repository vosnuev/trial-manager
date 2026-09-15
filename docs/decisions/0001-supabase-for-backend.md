# 0001. 백엔드로 Supabase 선택

## 상태
✅ 수락 (2026-09-16)

## 컨텍스트
기존에 사용하던 Base44 플랫폼에서 벗어나, GitHub에서 직접 만들고 빌드할 수 있는 환경이 필요했다. 따라서 인증/DB/스토리지/실시간 구독을 제공하는 백엔드 서비스가 필수.

비유: 이전에는 **임대 아파트**(Base44)에서 살았는데, 이제 **자기 집**(자체 백엔드)을 지어야 함. 집을 짓기 위해 벽돌/지붕/전기/배관 등 모든 부품을 직접 골라야 함.

## 고려한 옵션

| 옵션 | 한 줄 설명 |
|------|------|
| **Supabase** | PostgreSQL + Auth + Storage + Realtime을 한 번에 |
| **Firebase** | Firestore(NoSQL) + Auth + Storage + Realtime |
| **자체 Node.js + Postgres** | 서버/DB/인증을 직접 구축 |

## 결정
**Supabase**를 선택했다.

## 이유
1. **PostgreSQL (관계형 DB)** — 체험단처럼 정형화된 데이터(`Campaign`, `BlockedTime`)를 저장/조회/분석하기 좋음. SQL로 명확하게 쿼리 가능
2. **한 번에 다 있는 것** — DB + 인증 + 스토리지 + 실시간을 따로 조립할 필요 없음 (Firebase도 마찬가지지만 PostgreSQL 강점)
3. **한국 서버(ap-northeast-2)** — 지연 시간 ↓, 데이터 residency
4. **무료 tier로 충분** — 500MB DB + 50K 사용자 + 1GB Storage (개인 프로젝트엔 넉넉)
5. **Row Level Security (RLS)** — 사용자별 데이터 접근 제어를 SQL 정책으로 (보안)
6. **활발한 생태계** — React/Next.js 통합 문서, 커뮤니티 강함

## 트레이드오프

**얻은 것**:
- 백엔드 구축 시간 ↓ (DB/인증/스토리지 따로 안 만들어도 됨)
- PostgreSQL의 강력한 쿼리 (JOIN, 인덱스, 트랜잭션)
- 실시간 구독이 표준 기능 (별도 WebSocket 서버 불필요)
- 자동 Admin UI (Table Editor에서 직접 데이터 조회/수정)

**잃은 것**:
- 자체 인프라보다 약간 느린 응답 (managed service 특성)
- 무료 tier 한계 (대규모 트래픽 시 유료 전환 필요)
- SQL 작성 능력 필요 (PostgreSQL 문법)

## 대안 (왜 안 골랐나)

### Firebase
- **NoSQL (Firestore)** — JSON 트리 구조. 정형화된 데이터(`nearby_stations` 같은 nested array)를 다루기 까다로움
- 인덱스/JOIN 없음 — 복잡한 쿼리 비효율
- 실시간은 강하지만 DB 관계 표현력 ↓

### 자체 Node.js + Postgres
- **시간/비용 많이 듦** — 인증, DB 마이그레이션, 스토리지(S3 등), 실시간(WebSocket) 모두 직접 구현
- 작은 앱에는 과함 (오버엔지니어링)
- 서버 운영/배포/모니터링 직접 관리

## 설정 가이드

상세: `README.md` → "시작하기 → 1) Supabase 설정"

핵심:
1. [supabase.com](https://supabase.com) 프로젝트 생성
2. `supabase/migrations/001_initial_schema.sql` 실행
3. `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` 환경 변수 설정

## 관련 코드
- `src/api/supabaseClient.js` — 클라이언트 초기화
- `src/api/entities/campaigns.js`, `blockedTimes.js` — CRUD + Realtime
- `src/lib/AuthContext.jsx` — Supabase Auth 통합
- `supabase/migrations/001_initial_schema.sql` — 테이블 + RLS 정책