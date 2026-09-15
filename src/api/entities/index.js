/**
 * Entities index — base44.entities 호환
 *
 * 사용법:
 *   import { entities } from '@/api/entities';
 *   await entities.Campaign.list();
 *   await entities.BlockedTime.create({ ... });
 */

import * as Campaign from './campaigns';
import * as BlockedTime from './blockedTimes';

export const entities = {
  Campaign,
  BlockedTime,
};

// base44.client.apps.users.create — Supabase Auth 사용 권장
// OAuth 콜백, 사용자 초대 등은 Supabase Auth의 admin API 사용
export const users = {
  /**
   * 사용자 정보 조회
   */
  async me() {
    const { data, error } = await import('../supabaseClient').then(({ supabase }) =>
      supabase.auth.getUser()
    );
    if (error) throw error;
    return data?.user;
  },
};