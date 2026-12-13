import React, { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';
import {
  CalendarDays, Home, KanbanSquare, Map, PenLine, Plus, Search, CheckCircle2, Circle,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import MonthlyCalendar from '@/components/schedule/MonthlyCalendar';
import CampaignMap from '@/components/map/CampaignMap';
import { channelOf } from '@/components/campaign/ChannelBadge';

const BOARD_COLUMNS = [
  { id: 'before_visit', title: '체험 전', dot: 'bg-[#b9a892]' },
  { id: 'unwritten', title: '체험 완료 · 글 미작성', dot: 'bg-[#f0a33a]' },
  { id: 'writing', title: '글 작성중', dot: 'bg-[#1f8fae]' },
  { id: 'done', title: '완료', dot: 'bg-[#2e7d5b]' },
];

const boardColumnOf = (campaign) => {
  if (!campaign.visited) return 'before_visit';
  if (campaign.blog_status === '작성중') return 'writing';
  if (['작성완료', '발행완료'].includes(campaign.blog_status)) return 'done';
  return 'unwritten';
};

const dateValue = (value) => {
  if (!value) return null;
  try { return parseISO(value); } catch { return null; }
};

const shortDate = (value) => {
  const date = dateValue(value);
  return date ? format(date, 'M.d (EEE)', { locale: ko }) : '날짜 미정';
};

const stationOf = (campaign) => campaign.nearby_stations?.[0]?.text
  || campaign.nearby_stations?.[0]
  || '위치 미정';

const channelLabel = (campaign) => ({ blog: '블로그', reels: '릴스', shorts: '쇼츠', clip: '클립' }[channelOf(campaign)] || '블로그');

function MiniCalendar({ campaigns }) {
  const today = new Date();
  const first = new Date(today.getFullYear(), today.getMonth(), 1);
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(first);
    date.setDate(index - first.getDay() + 1);
    return date;
  });
  const eventDays = new Set(campaigns.flatMap((campaign) =>
    [campaign.scheduled_date, campaign.review_deadline].filter(Boolean)));

  return (
    <section>
      <div className="mb-3 flex items-center justify-between text-xs font-semibold">
        <span>{format(today, 'yyyy년 M월')}</span>
        <span className="font-normal text-[#7c7c82]">오늘 {format(today, 'M/d')}</span>
      </div>
      <div className="grid grid-cols-7 text-center text-[10px] text-[#7c7c82]">
        {'일월화수목금토'.split('').map(day => <span key={day}>{day}</span>)}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-y-1 text-center text-[11px]">
        {days.map((date) => {
          const key = format(date, 'yyyy-MM-dd');
          const isToday = key === format(today, 'yyyy-MM-dd');
          const inMonth = date.getMonth() === today.getMonth();
          return (
            <div key={key} className="relative flex h-7 items-center justify-center">
              <span className={`flex h-6 w-6 items-center justify-center rounded-md ${isToday ? 'bg-[#ffa43a] font-semibold text-[#452300]' : ''} ${inMonth ? '' : 'text-[#c9c7c3]'}`}>
                {date.getDate()}
              </span>
              {eventDays.has(key) && !isToday && <span className="absolute bottom-0 h-1 w-1 rounded-full bg-[#ffa43a]" />}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function CampaignDashboard({
  activeTab, setActiveTab, campaigns, filteredCampaigns, selectedDate, setSelectedDate,
  campaignsForSelectedDate, searchQuery, setSearchQuery, onImport, onLogin, onCreate,
  onEdit, onDelete, onSelect, onOpenBlog, onBulkVisited,
}) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const scheduled = campaigns
    .filter(campaign => campaign.scheduled_date)
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  // 지난 방문은 '다음 방문'이 아니다 — 오늘 이후만 본다
  const upcoming = scheduled.filter(campaign => {
    const date = dateValue(campaign.scheduled_date);
    return date && date >= startOfToday;
  });
  const nextVisit = upcoming[0] || null;
  // 마감도 이미 지난 것·체험 끝난 것은 '다음 마감'이 아니다
  const nearestDeadline = campaigns
    .filter(campaign => campaign.review_deadline && !campaign.visited)
    .filter(campaign => {
      const date = dateValue(campaign.review_deadline);
      return date && date >= startOfToday;
    })
    .sort((a, b) => a.review_deadline.localeCompare(b.review_deadline))[0];
  const writingCount = campaigns.filter(campaign => campaign.blog_status === '작성중').length;

    const [selectedIds, setSelectedIds] = useState([]);
    const [bulkSaving, setBulkSaving] = useState(false);
    const visibleIds = filteredCampaigns.map(campaign => campaign.id);
    const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selectedIds.includes(id));
    const toggleSelect = (id) => setSelectedIds(selectedIds.includes(id)
                                                    ? selectedIds.filter(selectedId => selectedId !== id)
                                                    : [...selectedIds, id]);
    const toggleSelectAllVisible = () => {
          if (allVisibleSelected) setSelectedIds(selectedIds.filter(id => !visibleIds.includes(id)));
          else setSelectedIds(Array.from(new Set([...selectedIds, ...visibleIds])));
    };
    const markSelectedVisited = async () => {
          if (!selectedIds.length || bulkSaving || !onBulkVisited) return;
          setBulkSaving(true);
          try { await onBulkVisited(selectedIds); setSelectedIds([]); } catch (e) { console.error('일괄 체험완료 저장에 실패했어요.', e); } finally { setBulkSaving(false); }
    };

  const navItems = [
    ['campaigns', Home, '홈'],
    ['schedule', CalendarDays, '캘린더'],
    ['board', KanbanSquare, '보드'],
    ['map', Map, '지도'],
  ];

  return (
    <div className="min-h-screen bg-white font-sans text-[#1d1d1f]">
      <header className="sticky top-0 z-20 flex h-[52px] items-center justify-between border-b border-[#e5e3df] bg-white px-3 sm:px-5">
        <div className="text-base font-bold tracking-tight">체험<span className="text-[#7a4500]">관</span></div>
        <div className="flex items-center gap-1">
          <span className="mr-2 hidden text-xs text-[#7c7c82] sm:inline">{format(new Date(), 'yyyy년 M월 d일 (EEE)', { locale: ko })}</span>
          <button onClick={onImport} className="rounded-md px-2.5 py-2 text-xs font-semibold text-[#7a4500] transition hover:bg-[#fdf1e2] sm:py-1.5">링크로 추가</button>
          <button onClick={onLogin} className="rounded-md px-2 py-2 text-xs font-medium text-[#3a3a3c] transition hover:bg-[#f5f4f1] sm:px-2.5 sm:py-1.5">로그인</button>
        </div>
      </header>

      <div className="grid min-h-[calc(100vh-52px)] lg:grid-cols-[228px_minmax(0,1fr)_292px]">
        <aside className="hidden border-r border-[#e5e3df] bg-[#fbfbfa] px-3 py-[18px] lg:flex lg:flex-col">
          <p className="mb-1.5 px-2 text-[10px] font-semibold tracking-[0.06em] text-[#7c7c82]">작업 공간</p>
          <nav className="space-y-0.5">
            {navItems.map(([id, Icon, label]) => (
              <button key={id} onClick={() => setActiveTab(id)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] font-medium transition ${activeTab === id ? 'bg-[#eae6df] font-semibold text-[#1d1d1f]' : 'text-[#3a3a3c] hover:bg-[#f1efeb]'}`}>
                <Icon className={`h-4 w-4 ${activeTab === id ? 'text-[#7a4500]' : 'text-[#7c7c82]'}`} strokeWidth={1.7} />{label}
              </button>
            ))}
            <button onClick={onOpenBlog} disabled={!campaigns[0]} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] font-medium text-[#3a3a3c] transition hover:bg-[#f1efeb] disabled:opacity-40">
              <PenLine className="h-4 w-4 text-[#7c7c82]" strokeWidth={1.7} />블로그 작업
            </button>
          </nav>
          {nextVisit && (
            <div className="mt-auto border-t border-[#e5e3df] px-2 pt-3.5">
              <p className="mb-1 text-[10px] font-semibold tracking-[0.06em] text-[#7c7c82]">다음 방문</p>
              <strong className="block text-xs">{shortDate(nextVisit.scheduled_date)} {nextVisit.scheduled_time || ''}</strong>
              <span className="mt-0.5 block text-[11px] text-[#5f5f66]">{nextVisit.name} · {stationOf(nextVisit)}</span>
              <button onClick={() => setActiveTab('schedule')} className="mt-2 text-[11px] font-semibold text-[#7a4500] hover:underline">일정에서 보기</button>
            </div>
          )}
        </aside>

        <main className="min-w-0 px-3 py-4 sm:px-8 sm:py-7">
          <div className="mb-4 flex items-start justify-between gap-3 sm:mb-5 sm:gap-4">
            <div>
              <h1 className="text-[22px] font-bold leading-tight tracking-[-0.02em] sm:text-[26px]">{{ campaigns: '홈', schedule: '캘린더', board: '보드', map: '지도' }[activeTab]}</h1>
              <p className="mt-1 text-xs text-[#5f5f66]">{campaigns.length}개 캠페인 · 방문 예정 {upcoming.length}건{nearestDeadline ? ` · 다음 마감 ${shortDate(nearestDeadline.review_deadline)}` : ''}</p>
            </div>
            <Button onClick={onCreate} size="sm" className="shrink-0 bg-[#1d1d1f] text-white hover:bg-[#3a3a3c]"><Plus className="mr-1 h-4 w-4" />직접 입력</Button>
          </div>

          <div className="mb-4 flex gap-1 overflow-x-auto pb-1 lg:hidden">
            {navItems.map(([id, Icon, label]) => <button key={id} onClick={() => setActiveTab(id)} className={`flex shrink-0 items-center gap-1 rounded-md px-3 py-2.5 text-xs ${activeTab === id ? 'bg-[#eae6df] font-semibold' : 'bg-[#fbfbfa]'}`}><Icon className="h-4 w-4" />{label}</button>)}
          </div>

          {(activeTab === 'campaigns' || activeTab === 'board') && (
                      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-[#e5e3df] bg-[#fbfbfa] px-3 py-2">
                                          <button type="button" onClick={toggleSelectAllVisible} className="flex items-center gap-1.5 text-xs font-semibold text-[#3a3a3c]">
                                            {allVisibleSelected ? <CheckCircle2 className="h-4 w-4 text-[#f0a33a]" /> : <Circle className="h-4 w-4 text-[#b9b6b0]" />}
                                                                전체선택
                                          </button>
                                          <span className="text-xs text-[#7c7c82]">{selectedIds.length}개 선택됨</span>
                                                            <div className="ml-auto flex items-center gap-2">
                                                                                  <button type="button" onClick={() => setSelectedIds([])} disabled={!selectedIds.length} className="rounded-md px-2 py-1.5 text-xs text-[#7c7c82] hover:bg-[#f1efeb] disabled:opacity-40">선택 해제</button>
                                                                                  <Button size="sm" onClick={markSelectedVisited} disabled={!selectedIds.length || bulkSaving} className="bg-[#1d1d1f] text-white hover:bg-[#3a3a3c]">{bulkSaving ? '저장 중…' : `선택한 ${selectedIds.length}개 체험완료`}</Button>
                                                            </div>
                      </div>
                    )}
          {activeTab === 'campaigns' && (
            <section>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 className="text-xs font-semibold text-[#5f5f66]">진행 중 <span className="ml-1 font-normal text-[#7c7c82]">{filteredCampaigns.length}</span></h2>
                <div className="relative w-40 sm:w-52">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7c7c82]" />
                  <Input value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="캠페인 검색" className="h-8 border-[#e5e3df] bg-white pl-8 text-xs shadow-none" />
                </div>
              </div>
              <div className="border-t border-[#e5e3df]">
                {filteredCampaigns.length === 0 ? <p className="py-12 text-center text-sm text-[#7c7c82]">표시할 캠페인이 없습니다.</p> : filteredCampaigns.map(campaign => {
                  const isDone = !!campaign.visited;
                  const itemColor = campaign.color || '#6b7280';
                  return (
                    <article key={campaign.id} tabIndex={0} role="button" onClick={() => onSelect(campaign)} onKeyDown={event => event.key === 'Enter' && onSelect(campaign)} className={`group grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 sm:gap-4 border-b border-[#efedea] px-2.5 py-3 transition hover:bg-[#f5f4f1] relative pl-4 ${isDone ? 'opacity-55' : ''}`}>
                      <div className="absolute left-0 top-2 bottom-2 w-1 rounded-r" style={{ backgroundColor: itemColor }} />
                                            <button type="button" aria-label={selectedIds.includes(campaign.id) ? '선택 해제' : '선택'} onClick={event => { event.stopPropagation(); toggleSelect(campaign.id); }} className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full">
                                              {selectedIds.includes(campaign.id) ? <CheckCircle2 className="h-5 w-5 text-[#f0a33a]" /> : <Circle className="h-5 w-5 text-[#b9b6b0]" />}
                                            </button>
                      <div className="min-w-0">
                        <h3 className={`flex items-center gap-2 text-sm font-semibold ${isDone ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                          {isDone ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <Circle className="w-4 h-4 shrink-0" style={{ color: itemColor }} />}
                          <span className="truncate">{campaign.name}</span>
                        </h3>
                        <p className="mt-1 truncate text-[11px] text-[#5f5f66]">{channelLabel(campaign)} · {campaign.blog_status || '미작성'} · {stationOf(campaign)}</p>
                      </div>
                      <div className="text-right text-xs tabular-nums"><strong className="block font-semibold">{shortDate(campaign.review_deadline)}</strong><span className={isDone ? 'text-emerald-600 font-medium' : 'text-[#7c7c82]'}>{isDone ? '체험 완료' : '체험 전'}</span></div>
                      <div className="flex shrink-0 gap-1 sm:hidden">
                        <button onClick={event => { event.stopPropagation(); onEdit(campaign); }} className="rounded px-2 py-1 text-[11px] text-[#3a3a3c] hover:bg-white">수정</button>
                        <button onClick={event => { event.stopPropagation(); onDelete(campaign.id); }} className="rounded px-2 py-1 text-[11px] text-red-600 hover:bg-white">삭제</button>
                      </div>
                      <div className="hidden gap-1 opacity-0 transition group-hover:opacity-100 sm:flex">
                        <button onClick={event => { event.stopPropagation(); onEdit(campaign); }} className="rounded px-2 py-1 text-[11px] hover:bg-white">수정</button>
                        <button onClick={event => { event.stopPropagation(); onDelete(campaign.id); }} className="rounded px-2 py-1 text-[11px] text-red-600 hover:bg-white">삭제</button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {activeTab === 'schedule' && <MonthlyCalendar campaigns={campaigns} onDateClick={setSelectedDate} selectedDate={selectedDate} onSelectCampaign={onSelect} />}
          {activeTab === 'schedule' && selectedDate && (
            <div className="mt-4 border-t border-[#e5e3df] pt-4">
              <h2 className="mb-2 text-sm font-semibold">{format(selectedDate, 'M월 d일 (EEE)', { locale: ko })}</h2>
              {campaignsForSelectedDate.length ? (
                <div className="space-y-2">
                  {campaignsForSelectedDate.map(campaign => {
                    const isDone = !!campaign.visited;
                    const itemColor = campaign.color || '#6b7280';
                    return (
                      <button
                        key={campaign.id}
                        onClick={() => onSelect(campaign)}
                        className={`flex items-center justify-between w-full rounded-lg border border-[#efedea] px-3 py-2.5 text-left text-sm transition hover:bg-[#f5f4f1] ${isDone ? 'opacity-55' : ''}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: itemColor }} />
                          {isDone ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <Circle className="w-4 h-4 shrink-0" style={{ color: itemColor }} />}
                          <span className={`font-semibold truncate ${isDone ? 'line-through text-slate-500' : 'text-slate-900'}`}>{campaign.name}</span>
                          {campaign.provided_service && <span className="text-xs text-slate-500 truncate">({campaign.provided_service})</span>}
                        </div>
                        <span className="text-xs text-slate-500 shrink-0">{campaign.scheduled_time || shortDate(campaign.scheduled_date)}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#7c7c82]">이 날짜에 예정된 체험단이 없습니다.</p>
              )}
            </div>
          )}

          {activeTab === 'board' && (
            <div className="grid gap-3 xl:grid-cols-4">
              {BOARD_COLUMNS.map(column => {
                const items = filteredCampaigns.filter(campaign => boardColumnOf(campaign) === column.id);
                return (
                  <section key={column.id} className="rounded-lg bg-[#f5f4f1] p-3">
                    <header className="mb-3 flex items-center justify-between">
                      <h2 className="flex items-center gap-2 text-xs font-semibold"><span className={`h-2 w-2 rounded-full ${column.dot}`} />{column.title}</h2>
                      <span className="text-xs tabular-nums text-[#7c7c82]">{items.length}</span>
                    </header>
                    <div className="space-y-2">
                      {items.length ? items.map(campaign => {
                        const isDone = !!campaign.visited;
                        const itemColor = campaign.color || '#6b7280';
                        return (
                          <article
                            key={campaign.id}
                            onClick={() => onSelect(campaign)}
                            className={`cursor-pointer rounded-md border border-[#e5e3df] bg-white p-3 transition hover:-translate-y-0.5 hover:shadow-sm relative overflow-hidden pl-3.5 ${isDone ? 'opacity-55' : ''}`}
                          >
                            <div className="absolute left-0 top-0 bottom-0 w-1 rounded-l" style={{ backgroundColor: itemColor }} />
                            <div className="flex items-center gap-1.5">
                              {isDone ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Circle className="w-3.5 h-3.5 shrink-0" style={{ color: itemColor }} />}
                              <h3 className={`text-sm font-semibold truncate ${isDone ? 'line-through text-slate-500' : 'text-slate-900'}`}>{campaign.name}</h3>
                             <button type="button" aria-label={selectedIds.includes(campaign.id) ? '선택 해제' : '선택'} onClick={event => { event.stopPropagation(); toggleSelect(campaign.id); }} className="ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded-full">
                           {selectedIds.includes(campaign.id) ? <CheckCircle2 className="h-5 w-5 text-[#f0a33a]" /> : <Circle className="h-5 w-5 text-[#b9b6b0]" />}
                             </button>
                                         </div>
                            <p className="mt-1 text-[11px] text-[#5f5f66]">{channelLabel(campaign)} · {campaign.blog_status || '미작성'}</p>
                            <dl className="mt-3 space-y-1 text-[11px]">
                              <div className="flex justify-between gap-2"><dt className="text-[#7c7c82]">마감</dt><dd>{shortDate(campaign.review_deadline)}</dd></div>
                              <div className="flex justify-between gap-2"><dt className="text-[#7c7c82]">방문</dt><dd className="truncate">{shortDate(campaign.scheduled_date)}</dd></div>
                              <div className="flex justify-between gap-2"><dt className="text-[#7c7c82]">역</dt><dd className="truncate">{stationOf(campaign)}</dd></div>
                            </dl>
                          </article>
                        );
                      }) : (
                        <p className="rounded-md border border-dashed border-[#d7d3ce] py-8 text-center text-[11px] text-[#7c7c82]">아직 카드가 없어요</p>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {activeTab === 'map' && (
            <CampaignMap
              campaigns={campaigns.filter(campaign => campaign.latitude && campaign.longitude)}
              onSelectCampaign={onSelect}
            />
          )}
        </main>

        <aside className="hidden border-l border-[#e5e3df] px-5 py-7 lg:block">
          <MiniCalendar campaigns={campaigns} />
          <section className="mt-6 border-t border-[#e5e3df] pt-4">
            <h2 className="mb-2 text-[10px] font-semibold tracking-[0.06em] text-[#7c7c82]">리마인더</h2>
            <div className="space-y-0">
              {upcoming.slice(0, 3).map(campaign => <button key={campaign.id} onClick={() => onSelect(campaign)} className="flex w-full gap-2 border-b border-[#efedea] py-2.5 text-left"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: campaign.color || '#1f8fae' }} /><span><strong className="block text-xs">{shortDate(campaign.scheduled_date)} {campaign.scheduled_time || ''}</strong><span className="text-[11px] text-[#5f5f66]">{campaign.name} 방문</span></span></button>)}
              {!upcoming.length && <p className="text-[11px] text-[#7c7c82]">예정된 방문이 없습니다.</p>}
            </div>
          </section>
          <section className="mt-6 grid grid-cols-2 gap-2 border-t border-[#e5e3df] pt-4 text-xs">
            <div><span className="text-[#7c7c82]">체험 완료</span><strong className="mt-1 block text-lg tabular-nums">{campaigns.filter(campaign => campaign.visited).length}</strong></div>
            <div><span className="text-[#7c7c82]">글 작성 중</span><strong className="mt-1 block text-lg tabular-nums">{writingCount}</strong></div>
          </section>
        </aside>
      </div>
    </div>
  );
}
