/**
 * cn() — Tailwind 클래스 합성 유틸
 * shadcn/ui 표준 패턴
 */
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/**
 * 날짜 포맷
 */
export function formatDate(dateString, formatStr = 'yyyy-MM-dd') {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return dateString;
  }
}

/**
 * 페이지 URL 생성 (base44 createPageUrl 호환)
 */
export function createPageUrl(name) {
  return name === 'Home' ? '/' : `/${name}`;
}