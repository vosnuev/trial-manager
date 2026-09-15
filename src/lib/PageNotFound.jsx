/**
 * 404 페이지 — base44 PageNotFound 호환
 */

import React from 'react';
import { Link } from 'react-router-dom';

export default function PageNotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-slate-300 mb-4">404</h1>
        <p className="text-lg text-slate-700 mb-6">페이지를 찾을 수 없습니다.</p>
        <Link
          to="/"
          className="inline-block bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg text-sm transition"
        >
          홈으로 돌아가기
        </Link>
      </div>
    </div>
  );
}