/**
 * 로컬 서버(/local-api/api/db)를 통해 Supabase 테이블을 다룬다.
 * 브라우저에는 DB 키가 없고 로그인도 없다. 맥 서버가 비밀 키로 대신 접근한다.
 * base44.entities.X 호환: list / filter / get / create / update / delete / subscribe
 */
import { localRequest } from '../localServer';

export function makeTable(table) {
  const base = `/api/db/${table}`;
  const list = () => localRequest(base);
  return {
    list,
    async filter(filters = {}) {
      const rows = await list();
      return rows.filter((r) =>
        Object.entries(filters).every(([k, v]) => (Array.isArray(v) ? v.includes(r[k]) : r[k] === v)));
    },
    get: (id) => localRequest(`${base}/${id}`),
    create: (payload) => localRequest(base, { method: 'POST', json: payload }),
    update: (id, payload) => localRequest(`${base}/${id}`, { method: 'PATCH', json: payload }),
    delete: (id) => localRequest(`${base}/${id}`, { method: 'DELETE' }),
    remove: (id) => localRequest(`${base}/${id}`, { method: 'DELETE' }),
    // 실시간 구독 대신 화면 포커스 때 다시 불러온다 (react-query 기본 동작)
    subscribe: () => () => {},
  };
}
