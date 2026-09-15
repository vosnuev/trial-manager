/**
 * BlockedTime entity wrapper (차단 시간)
 * base44.entities.BlockedTime 호환
 */

import { supabase } from '../supabaseClient';

const TABLE = 'blocked_times';

export async function list(userId = null) {
  let query = supabase.from(TABLE).select('*').order('day_of_week').order('start_time');
  if (userId) query = query.eq('user_id', userId);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function filter(filters = {}) {
  let query = supabase.from(TABLE).select('*');
  Object.entries(filters).forEach(([key, value]) => {
    query = query.eq(key, value);
  });
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function create(payload) {
  const { data, error } = await supabase.from(TABLE).insert([payload]).select().single();
  if (error) throw error;
  return data;
}

export async function update(id, payload) {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function remove(id) {
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}

export function subscribe(handler) {
  const channel = supabase
    .channel('blocked-times-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, (payload) => {
      const typeMap = { INSERT: 'create', UPDATE: 'update', DELETE: 'delete' };
      handler({
        id: payload.new?.id || payload.old?.id,
        type: typeMap[payload.eventType],
        data: payload.new || payload.old,
      });
    })
    .subscribe();

  return () => supabase.removeChannel(channel);
}

export const BlockedTime = {
  list,
  filter,
  create,
  update,
  delete: remove,
  subscribe,
};