/**
 * Geocoding API wrapper
 * - 기본: Kakao Local API (주소 → 좌표)
 * - 폴백: Naver Cloud Geocoding
 *
 * 사용법:
 *   import { geocode } from '@/api/geocoding';
 *   const { latitude, longitude } = await geocode('서울 강남구 테헤란로');
 */

const KAKAO_KEY = import.meta.env.VITE_KAKAO_REST_API_KEY;
const NAVER_CLIENT_ID = import.meta.env.VITE_NAVER_CLIENT_ID;
const NAVER_CLIENT_SECRET = import.meta.env.VITE_NAVER_CLIENT_SECRET;

/**
 * 한국 주소를 위도/경도로 변환
 * @param {string} address - 한국 주소 (도로명 또는 지번)
 * @returns {Promise<{latitude: number, longitude: number, source: string}>}
 */
export async function geocode(address) {
  if (!address || typeof address !== 'string') {
    throw new Error('주소를 입력해주세요.');
  }

  const trimmed = address.trim();
  if (!trimmed) throw new Error('주소를 입력해주세요.');

  // 1) Kakao 시도
  if (KAKAO_KEY) {
    try {
      const result = await kakaoGeocode(trimmed);
      if (result) return { ...result, source: 'kakao' };
    } catch (err) {
      console.warn('[Geocoding] Kakao 실패, Naver로 폴백:', err.message);
    }
  }

  // 2) Naver 폴백
  if (NAVER_CLIENT_ID && NAVER_CLIENT_SECRET) {
    try {
      const result = await naverGeocode(trimmed);
      if (result) return { ...result, source: 'naver' };
    } catch (err) {
      console.error('[Geocoding] Naver도 실패:', err.message);
    }
  }

  throw new Error('주소를 좌표로 변환할 수 없습니다. 환경변수(VITE_KAKAO_REST_API_KEY 또는 VITE_NAVER_CLIENT_ID/SECRET)를 확인해주세요.');
}

/**
 * Kakao Local API — 주소 검색
 * Docs: https://developers.kakao.com/docs/latest/ko/local/dev-guide#address-coord
 */
async function kakaoGeocode(address) {
  const response = await fetch(
    `https://dapi.kakao.com/v2/local/search/address.json?query=${encodeURIComponent(address)}`,
    {
      headers: {
        Authorization: `KakaoAK ${KAKAO_KEY}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Kakao API 오류: ${response.status}`);
  }

  const data = await response.json();
  const doc = data.documents?.[0];

  if (!doc) {
    // 도로명 실패 → 키워드 검색으로 재시도
    return kakaoKeywordSearch(address);
  }

  return {
    latitude: parseFloat(doc.y),
    longitude: parseFloat(doc.x),
    address_name: doc.address_name,
  };
}

/**
 * Kakao 키워드 검색 — 도로명 주소로 못 찾을 때
 */
async function kakaoKeywordSearch(keyword) {
  const response = await fetch(
    `https://dapi.kakao.com/v2/local/search/keyword.json?query=${encodeURIComponent(keyword)}`,
    {
      headers: {
        Authorization: `KakaoAK ${KAKAO_KEY}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Kakao Keyword API 오류: ${response.status}`);
  }

  const data = await response.json();
  const doc = data.documents?.[0];

  if (!doc) return null;

  return {
    latitude: parseFloat(doc.y),
    longitude: parseFloat(doc.x),
    address_name: doc.address_name || doc.place_name,
  };
}

/**
 * Naver Cloud Geocoding API
 * Docs: https://api.ncloud-docs.com/docs/ai-naver-maps-geocoding
 */
async function naverGeocode(address) {
  const response = await fetch(
    `https://naveropenapi.apigw.ntruss.com/map-geocode/v2/geocode?query=${encodeURIComponent(address)}`,
    {
      headers: {
        'X-NCP-APIGW-API-KEY-ID': NAVER_CLIENT_ID,
        'X-NCP-APIGW-API-KEY': NAVER_CLIENT_SECRET,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Naver API 오류: ${response.status}`);
  }

  const data = await response.json();
  const addr = data.addresses?.[0];

  if (!addr) return null;

  return {
    latitude: parseFloat(addr.y),
    longitude: parseFloat(addr.x),
    address_name: addr.roadAddress || addr.jibunAddress,
  };
}

export const isGeocodingConfigured = () => Boolean(KAKAO_KEY || (NAVER_CLIENT_ID && NAVER_CLIENT_SECRET));