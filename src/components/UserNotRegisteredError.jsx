/**
 * 미인증 사용자 안내 컴포넌트
 * base44의 UserNotRegisteredError 호환
 */

import React from 'react';
import { Button } from '@/components/ui/button';

export default function UserNotRegisteredError() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="bg-white rounded-lg shadow-md p-8 max-w-md w-full text-center">
        <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-orange-100 flex items-center justify-center">
          <svg className="w-6 h-6 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M5 19h14a2 2 0 001.84-2.75L13.74 4a2 2 0 00-3.48 0L3.16 16.25A2 2 0 005 19z" />
          </svg>
        </div>
        <h2 className="text-xl font-semibold text-slate-800 mb-2">접근 권한이 없습니다</h2>
        <p className="text-sm text-slate-600 mb-6">
          관리자에게 체험단 매니저 앱 접근 권한을 요청해주세요.
        </p>
        <Button onClick={() => window.location.reload()}>다시 시도</Button>
      </div>
    </div>
  );
}