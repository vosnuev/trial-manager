/**
 * TanStack Query client — base44 표준 queryClientInstance 호환
 *
 * 사용법 (기존과 동일):
 *   import { QueryClientProvider } from '@tanstack/react-query';
 *   import { queryClientInstance } from '@/lib/query-client';
 *
 *   <QueryClientProvider client={queryClientInstance}>
 *     ...
 *   </QueryClientProvider>
 */

import { QueryClient } from '@tanstack/react-query';

export const queryClientInstance = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,        // 5분간 캐시 신선
      cacheTime: 1000 * 60 * 30,       // 30분간 메모리 유지
      refetchOnWindowFocus: false,
      // 토큰 오류(401)는 다시 시도해도 같으므로 재시도하지 않는다.
      retry: (failureCount, error) => error?.status !== 401 && failureCount < 1,
    },
    mutations: {
      retry: 0,
    },
  },
});