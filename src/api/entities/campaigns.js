/**
 * Campaign entity wrapper (base44.entities.Campaign 호환)
 *
 * 기존 base44 API:
 *   await base44.entities.Campaign.list()
 *   await base44.entities.Campaign.filter({ status: '대기중' })
 *   await base44.entities.Campaign.create({ name: '...' })
 *   await base44.entities.Campaign.update(id, { ... })
 *   await base44.entities.Campaign.delete(id)
 *   const unsub = base44.entities.Campaign.subscribe(handler)
 *
 * Supabase 버전으로 매핑:
 *   - list / filter → SELECT 쿼리 (order: created_at desc)
 *   - create → INSERT
 *   - update → UPDATE
 *   - delete → DELETE
 *   - subscribe → Realtime channel
 *
 * 주의: 테이블 이름은 Supabase에서 'campaigns' (소문자, 복수)로 생성 가정.
 *       생성 스크립트는 supabase/migrations/ 참조.
 */

import { supabase } from '../supabaseClient';

const TABLE = 'campaigns';

/**
 * 모든 캠페인 조회
 * @param {string} [userId] - 사용자 ID (RLS와 함께 사용)
 * @returns {Promise<Array>}
 */
export async function list(userId = null) {
  let query = supabase.from(TABLE).select('*').order('created_at', { ascending: false });

  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

/**
 * 조건 필터 조회 (Supabase RPC 사용 안 함, 단순 where 조건)
 * @param {Object} filters
 * @returns {Promise<Array>}
 */
export async function filter(filters = {}) {
  let query = supabase.from(TABLE).select('*').order('created_at', { ascending: false });

  Object.entries(filters).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      query = query.in(key, value);
    } else {
      query = query.eq(key, value);
    }
  });

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

/**
 * 단건 조회
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function get(id) {
  const { data, error } = await supabase.from(TABLE).select('*').eq('id', id).single();
  if (error) throw error;
  return data;
}

/**
 * 캠페인 생성
 * @param {Object} payload
 * @returns {Promise<Object>}
 */
export async function create(payload) {
  const { data, error } = await supabase
    .from(TABLE)
    .insert([payload])
    .select()
    .single();
  if (error) throw error;
  return data;
}

/**
 * 캠페인 수정
 * @param {string} id
 * @param {Object} payload
 * @returns {Promise<Object>}
 */
export async function update(id, payload) {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ ...payload,, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

/**
 * 캠페인 삭제
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function remove(id) {
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}

/**
 * 실시간 구독
 * @param {Function} handler - (event) => void
 *   event 형식: { id, type: 'create'|'update'|'delete', data }
 * @param {string} [userId]
 * @returns {Function} unsubscribe
 */
export function subscribe(handler, userId = null) {
  const channel = supabase
    .channel('campaigns-changes')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: TABLE },
      (payload) => {
        // payload.eventType: INSERT / UPDATE / DELETE
        const typeMap = { INSERT: 'create', UPDATE: 'update', DELETE: 'delete' };
        const type = typeMap[payload.eventType] || payload.eventType;

        handler({
          id: payload.new?.id || payload.old?.id,
          type,
          data: payload.new || payload.old,
        });
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export const Campaign = {
  list,
  filter,
  get,
  create,
  update,
  delete: remove,
  subscribe,
};