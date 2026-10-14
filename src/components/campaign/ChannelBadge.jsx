import React from 'react';

export const CHANNELS = [
  ['blog', '블로그', 'bg-green-50 text-green-700 border-green-200'],
  ['reels', '릴스', 'bg-pink-50 text-pink-700 border-pink-200'],
  ['clip', '클립', 'bg-violet-50 text-violet-700 border-violet-200'],
  ['etc', '기타', 'bg-slate-50 text-slate-600 border-slate-200'],
];
export const channelOf = (c) => (CHANNELS.some(([k]) => k === c?.channel) ? c.channel : 'blog');
export const isBlog = (c) => channelOf(c) === 'blog';

export default function ChannelBadge({ channel }) {
  const [, label, cls] = CHANNELS.find(([k]) => k === channel) || CHANNELS[0];
  return <span className={`text-[11px] px-1.5 py-0.5 rounded border font-medium whitespace-nowrap ${cls}`}>{label}</span>;
}
