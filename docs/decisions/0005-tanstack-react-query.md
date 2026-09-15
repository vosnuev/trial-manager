# 0005. 서버 상태 관리로 TanStack Query 선택

## 상태
✅ 수락 (2026-09-16)

## 컨텍스트
Supabase에서 데이터를 가져오고 (`SELECT`), 변경 (`INSERT/UPDATE/DELETE`), 다시 가져오는 (`refetch`) 흐름이 빈번하다. useState/useEffect로 직접 관리하면 코드가 지저분해진다.

비유: 택배 추적 — "택배 어디 있지?" 물을 때마다 통화하는 대신, **자동으로 알려주는 알림 시스템**이 필요.

## 고려한 옵션

| 옵션 | 한 줄 설명 | 번들 크기 | 학습 곡선 |
|------|------|------|------|
| **TanStack Query (React Query)** | 서버 상태 전용 라이브러리 | 🟢 작음 | 🟢 낮음 |
| SWR | Vercel의 데이터 fetching 라이브러리 | 🟢 작음 | 🟢 낮음 |
| Redux Toolkit + RTK Query | 풀스택 상태 관리 | 🔴 큼 | 🔴 높음 |
| useState + useEffect | React 기본 | 🟢 0 | 🟢 없음 |

## 결정
**TanStack Query (React Query) v5**를 선택했다.

## 이유
1. **서버 상태 전용** — 캐싱, 재검증, 재시도, 페이지네이션 모두 자동 처리
2. **단순한 API** — `useQuery`, `useMutation` 두 가지로 90% 해결
3. **Supabase Realtime과 궁합** — `invalidateQueries`로 실시간 업데이트 시 캐시 자동 갱신
4. **Devtools 내장** — React Query Devtools로 캐시 상태 시각화
5. **Base44 빌더가 표준으로 쓰던 것** — 기존 코드 패턴 유지 (`queryClientInstance`)

## 트레이드오프

**얻은 것**:
- 보일러플레이트 80% 감소 (useState + useEffect → useQuery 한 줄)
- 자동 캐싱 (같은 데이터 재요청 안 함)
- 자동 재시도 (네트워크 끊겼다 회복 시)
- 자동 재검증 (window focus, mount, interval)
- Optimistic update (좋아요 누르면 UI 먼저, 서버는 나중)

**잃은 것**:
- 학습해야 할 개념 (staleTime, cacheTime, queryKey)
- 클라이언트 전역 상태(theme, modal)는 여전히 별도 (Zustand 등) 필요
- 디버깅 어려울 수 있음 (캐시 + 서버 동기화 이슈)

## 대안 (왜 안 골랐나)

### SWR
- TanStack Query보다 기능 적음 (mutations, optimistic update 약함)
- Vercel 주도로 React Query와 비슷하지만 생태계 작음

### Redux Toolkit + RTK Query
- **오버킬** — 이 앱은 서버 상태가 주이고 클라이언트 상태는 거의 없음
- 보일러플레이트 많음 (slice, reducer, action, selector...)
- RTK Query만 쓰면 되긴 하지만, 그러면 TanStack Query와 거의 같음

### useState + useEffect
- 외부 의존성 0
- **하지만** 캐싱, 재시도, 재검증을 직접 다 구현 → 코드 5배 ↑

## 프로젝트에서의 사용

```js
// src/lib/query-client.js
import { QueryClient } from '@tanstack/react-query';

export const queryClientInstance = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,        // 5분간 신선
      cacheTime: 1000 * 60 * 30,       // 30분간 메모리 유지
      refetchOnWindowFocus: false,
    },
  },
});
```

```jsx
// src/pages/Home.jsx — 캠페인 목록 조회
const { data: campaigns = [] } = useQuery({
  queryKey: ['campaigns'],
  queryFn: () => base44.entities.Campaign.list(),
});

// 생성/수정/삭제 후 캐시 무효화
const mutation = useMutation({
  mutationFn: (data) => base44.entities.Campaign.create(data),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaigns'] }),
});
```

## 설정 가이드

```bash
npm install @tanstack/react-query
```

```jsx
// src/main.jsx
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClientInstance } from '@/lib/query-client';

<QueryClientProvider client={queryClientInstance}>
  <App />
</QueryClientProvider>
```

## 관련 코드
- `src/lib/query-client.js` — QueryClient 인스턴스
- `src/App.jsx` — QueryClientProvider 래핑
- `src/pages/Home.jsx` — useQuery + useMutation 사용 예시