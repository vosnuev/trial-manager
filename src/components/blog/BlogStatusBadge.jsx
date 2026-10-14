import React from 'react';

const STYLE = {
  미작성: 'bg-slate-100 text-slate-600',
  작성중: 'bg-amber-100 text-amber-700',
  작성완료: 'bg-blue-100 text-blue-700',
  발행완료: 'bg-green-100 text-green-700',
};
const LABEL = { 작성완료: '작성완료·미발행' };

export default function BlogStatusBadge({ status }) {
  const s = status || '미작성';
  return (
    <span className={`text-[11px] px-1.5 py-0.5 rounded font-medium whitespace-nowrap ${STYLE[s] || STYLE.미작성}`}>
      {LABEL[s] || s}
    </span>
  );
}
