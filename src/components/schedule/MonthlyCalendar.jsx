import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, CheckCircle2, Circle, MapPin, Clock } from 'lucide-react';
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  addDays, addMonths, subMonths, isSameMonth, isSameDay, parseISO
} from 'date-fns';
import { ko } from 'date-fns/locale';

export default function MonthlyCalendar({ campaigns = [], onDateClick, selectedDate, onSelectCampaign }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const isCampaignCompleted = (c) => Boolean(
    c.visited || c.status === '체험완료' || c.status === '리뷰완료' || c.blog_status === '발행완료'
  );

  const getCampaignsForDate = (date) => {
    return campaigns.filter(campaign => {
      // 1) 방문 확정일
      if (campaign.scheduled_date) {
        try {
          const scheduledDate = parseISO(campaign.scheduled_date);
          if (isSameDay(date, scheduledDate)) return true;
        } catch {
          // ignore parse error
        }
      }

      // 2) 마감일
      if (campaign.review_deadline) {
        try {
          const deadline = parseISO(campaign.review_deadline);
          if (isSameDay(date, deadline)) return true;
        } catch {
          // ignore parse error
        }
      }

      // 3) 체험 가능 요일 (확정일이 없는 경우 리뷰마감일까지 표시)
      if (!campaign.scheduled_date && campaign.available_days && campaign.available_days.length > 0) {
        const dayOfWeek = format(date, 'EEE', { locale: ko });
        const isAvailableDay = campaign.available_days.includes(dayOfWeek);
        if (isAvailableDay && campaign.review_deadline) {
          try {
            const deadline = parseISO(campaign.review_deadline);
            return date <= deadline && date >= new Date();
          } catch {
            return false;
          }
        }
      }

      return false;
    });
  };

  const renderHeader = () => {
    return (
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            className="h-8 w-8"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="text-base font-bold tracking-tight text-slate-800">
            {format(currentMonth, 'yyyy년 M월', { locale: ko })}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            className="h-8 w-8"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Apple Reminders 스타일 범례 */}
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="flex items-center gap-1">
            <Circle className="w-3 h-3 text-slate-400" /> 미완료
          </span>
          <span className="flex items-center gap-1 text-slate-400 line-through">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> 완료
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentMonth(new Date())}
            className="h-7 text-xs px-2"
          >
            오늘
          </Button>
        </div>
      </div>
    );
  };

  const renderDays = () => {
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    const colors = ['text-rose-500', 'text-slate-600', 'text-slate-600', 'text-slate-600', 'text-slate-600', 'text-slate-600', 'text-blue-500'];
    return (
      <div className="grid grid-cols-7 gap-1 mb-1">
        {days.map((day, idx) => (
          <div key={day} className={`text-center text-xs font-semibold py-1.5 ${colors[idx]}`}>
            {day}
          </div>
        ))}
      </div>
    );
  };

  const renderCells = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const rows = [];
    let days = [];
    let day = startDate;

    while (day <= endDate) {
      for (let i = 0; i < 7; i++) {
        const formattedDate = format(day, 'd');
        const cloneDay = day;
        const campaignsOnDay = getCampaignsForDate(cloneDay);
        const isSelected = selectedDate && isSameDay(day, selectedDate);
        const isCurrentMonth = isSameMonth(day, monthStart);
        const isToday = isSameDay(day, new Date());

        const dayOfWeek = day.getDay();
        const dateColor = dayOfWeek === 0 ? 'text-rose-500' : dayOfWeek === 6 ? 'text-blue-500' : 'text-slate-700';

        days.push(
          <div
            key={day.toISOString()}
            className={`min-h-[52px] sm:min-h-[88px] p-1 sm:p-1.5 border border-slate-100 rounded-md sm:rounded-lg cursor-pointer transition-all flex flex-col justify-between ${
              !isCurrentMonth ? 'bg-slate-50/60 text-slate-300' : 'bg-white hover:border-slate-300 hover:shadow-xs'
            } ${isSelected ? 'ring-2 ring-orange-500 bg-orange-50/40' : ''}`}
            onClick={() => onDateClick?.(cloneDay)}
          >
            {/* 날짜 숫자 */}
            <div className="flex items-center justify-between">
              <span
                className={`text-[11px] sm:text-xs font-semibold flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full ${
                  isToday ? 'bg-orange-500 text-white font-bold' : isCurrentMonth ? dateColor : 'text-slate-300'
                }`}
              >
                {formattedDate}
              </span>
              {campaignsOnDay.length > 0 && (
                <span className="hidden sm:inline text-[10px] text-slate-400 font-medium tabular-nums">
                  {campaignsOnDay.length}
                </span>
              )}
            </div>

            {/* 좁은 화면: 점으로만 표시 */}
            {campaignsOnDay.length > 0 && (
              <div className="flex flex-wrap gap-0.5 sm:hidden">
                {campaignsOnDay.slice(0, 4).map((campaign) => (
                  <span
                    key={campaign.id}
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: campaign.color || '#3b82f6' }}
                  />
                ))}
              </div>
            )}

            {/* 넓은 화면: Apple Reminders 스타일 일정 목록 */}
            <div className="hidden sm:block space-y-1 mt-1 flex-1">
              {campaignsOnDay.slice(0, 3).map((campaign) => {
                const isDone = isCampaignCompleted(campaign);
                const color = campaign.color || '#3b82f6';
                let isScheduled = false;
                let isDeadline = false;

                try {
                  if (campaign.scheduled_date) {
                    isScheduled = isSameDay(cloneDay, parseISO(campaign.scheduled_date));
                  }
                  if (campaign.review_deadline) {
                    isDeadline = isSameDay(cloneDay, parseISO(campaign.review_deadline));
                  }
                } catch {
                  // ignore
                }

                return (
                  <div
                    key={campaign.id}
                    onClick={(e) => {
                      if (onSelectCampaign) {
                        e.stopPropagation();
                        onSelectCampaign(campaign);
                      }
                    }}
                    className={`text-[11px] leading-tight px-1.5 py-1 rounded-md flex items-center gap-1.5 transition-all truncate border select-none ${
                      isDone
                        ? 'opacity-40 line-through bg-slate-100 border-slate-200 text-slate-500'
                        : 'font-semibold text-slate-900 border-transparent hover:shadow-sm'
                    }`}
                    style={{
                      backgroundColor: isDone ? undefined : `${color}18`,
                      borderLeftWidth: '3px',
                      borderLeftColor: color,
                    }}
                    title={`${campaign.name} (${isDone ? '완료' : '진행중'})`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600" />
                    ) : (
                      <Circle className="w-3 h-3 shrink-0" style={{ color }} />
                    )}
                    <span className="truncate flex-1">{campaign.name}</span>
                    {isScheduled && !isDone && (
                      <span className="text-[9px] shrink-0 text-orange-600 font-normal">방문</span>
                    )}
                    {isDeadline && !isScheduled && !isDone && (
                      <span className="text-[9px] shrink-0 text-rose-500 font-normal">마감</span>
                    )}
                  </div>
                );
              })}
              {campaignsOnDay.length > 3 && (
                <div className="text-[10px] text-slate-400 font-medium pl-1">
                  +{campaignsOnDay.length - 3}개 더보기
                </div>
              )}
            </div>
          </div>
        );
        day = addDays(day, 1);
      }
      rows.push(
        <div key={day.toISOString()} className="grid grid-cols-7 gap-1">
          {days}
        </div>
      );
      days = [];
    }

    return <div className="space-y-1">{rows}</div>;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
      {renderHeader()}
      {renderDays()}
      {renderCells()}
    </div>
  );
}
