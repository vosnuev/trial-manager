/**
 * base44 client 호환 wrapper
 *
 * 기존 코드:
 *   import { base44 } from '@/api/base44Client';
 *   await base44.entities.Campaign.list();
 *   await base44.integrations.Core.InvokeLLM({ prompt: ... });
 *
 * 변경 후:
 *   import { base44 } from '@/api/client';
 *   // 동일하게 사용 가능
 *   await base44.entities.Campaign.list();
 *   await base44.integrations.Geocoding.convert({ prompt: ... });
 */

import { entities } from './entities';
import { geocode } from './geocoding';

export const base44 = {
  entities,
  integrations: {
    /**
     * 한국 주소 → 좌표 변환 (base44.integrations.Core.InvokeLLM 대체)
     * @param {Object} params
     * @param {string} params.prompt - 프롬프트 (한국 주소가 포함된 텍스트)
     * @returns {Promise<{latitude: number, longitude: number}>}
     */
    async InvokeLLM({ prompt }) {
      // 프롬프트에서 한국 주소 추출 시도
      // 패턴: 따옴표 안에 있는 주소
      const match = prompt.match(/[""]([^""]+)[""]/);
      const address = match ? match[1] : prompt;

      const result = await geocode(address);
      return {
        latitude: result.latitude,
        longitude: result.longitude,
        address_name: result.address_name,
        source: result.source,
      };
    },

    /**
     * 파일 업로드 (Supabase Storage)
     */
    async UploadFile({ file }) {
      const { supabase } = await import('./supabaseClient');
      const fileName = `${Date.now()}-${file.name}`;
      const filePath = `campaigns/${fileName}`;

      const { error } = await supabase.storage
        .from('public-files')
        .upload(filePath, file, { cacheControl: '3600', upsert: false });

      if (error) throw error;

      const { data: urlData } = supabase.storage.from('public-files').getPublicUrl(filePath);

      return { file_url: urlData.publicUrl };
    },
  },
};

export default base44;