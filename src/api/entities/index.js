/**
 * Entities index — base44.entities 호환
 *
 * 사용법:
 *   import { entities } from '@/api/entities';
 *   await entities.Campaign.list();
 *   await entities.BlockedTime.create({ ... });
 */

import Campaign from './campaigns';
import BlockedTime from './blockedTimes';

export const entities = {
  Campaign,
  BlockedTime,
};

// 로그인 없는 1인용 앱: 사용자 정보는 고정
export const users = {
  async me() {
    return { id: 'local', email: 'local' };
  },
};
