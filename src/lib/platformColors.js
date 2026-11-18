// 체험단 플랫폼별 기본 색상 지정
export const DEFAULT_PLATFORMS = [
  { name: '리뷰노트', color: '#06b6d4', label: '하늘색' },
  { name: '포포몬', color: '#8b5cf6', label: '보라색' },
  { name: '서울오빠', color: '#3b82f6', label: '파란색' },
  { name: '레뷰', color: '#1e293b', label: '검은색' },
  { name: '디너의여왕', color: '#ec4899', label: '분홍색' },
  { name: '강남맛집', color: '#f97316', label: '주황색' },
];

const STORAGE_KEY = 'trial_platform_settings_v1';

export function getPlatformList() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    // ignore
  }
  return DEFAULT_PLATFORMS;
}

export function savePlatformList(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    // ignore
  }
}

export function getPlatformColor(platformName) {
  if (!platformName) return '#6b7280';
  const list = getPlatformList();
  const found = list.find(p => p.name.trim().toLowerCase() === platformName.trim().toLowerCase());
  return found ? found.color : '#6b7280';
}
