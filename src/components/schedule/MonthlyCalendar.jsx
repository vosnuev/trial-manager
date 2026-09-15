import React, { useState, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, addMonths, subMonths, isSameMonth, isSameDay, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';


export default function MonthlyCalendar({ campaigns, onDateClick, selectedDate }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());


  const getCampaignsForDate = (date) => {
    return campaigns.filter(campaign => {
      // 체험확정날짜가 있으면 그날짜만 표시
      if (campaign.scheduled_date) {
        try {
          const scheduledDate = parseISO(campaign.scheduled_date);
          return isSameDay(date, scheduledDate);
        } catch {
          return false;
        }
      }

      // 체험확정날짜가 없으면 체험가능요일에 따라 리뷰마감일까지 표시
      if (!campaign.available_days || campaign.available_days.length === 0) {
        return false;
      }

      const dayOfWeek = format(date, 'EEE', { locale: ko });
      const isAvailableDay = campaign.available_days.includes(dayOfWeek);

      if (!isAvailableDay) return false;

      // 리뷰마감일 체크
      if (campaign.review_deadline) {
        try {
          const deadline = parseISO(campaign.review_deadline);
          return date <= deadline && date >= new Date();
        } catch {
          return false;
        }
      }

      return true;
    });
  };


  const renderHeader = () => {
    return (
      <div className="flex items-center justify-between mb-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <h2 className="text-lg font-semibold">
          {format(currentMonth, 'yyyy년 M월', { locale: ko })}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    );
  };


  const renderDays = () => {
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    const colors = ['text-red-500', 'text-slate-700', 'text-slate-700', 'text-slate-700', 'text-slate-700', 'text-slate-700', 'text-blue-500'];
    return (
      <div className="grid grid-cols-7 gap-1 mb-2">
        {days.map((day, idx) => (
          <div key={day} className={`text-center text-xs font-medium py-2 ${colors[idx]}`}>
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
        const dateColor = dayOfWeek === 0 ? 'text-red-500' : dayOfWeek === 6 ? 'text-blue-500' : '';
        days.push(
          <div
            key={day}
            className={`min-h-[60px] p-1 border-b border-slate-100 cursor-pointer transition-colors ${
              !isCurrentMonth ? 'bg-slate-50 text-slate-400' : 'bg-white hover:bg-slate-50'
            } ${isSelected ? 'bg-orange-50' : ''}`}
            onClick={() => onDateClick(cloneDay)}
          >
            <div className={`text-xs font-medium mb-1 ${isToday ? 'text-orange-600' : dateColor}`}>
              {formattedDate}
            </div>
            <div className="space-y-0.5">
              {campaignsOnDay.slice(0, 3).map((campaign, idx) => (
                <div
                  key={idx}
                  className="text-[10px] bg-blue-100 text-blue-700 px-1 py-0.5 rounded truncate"
                  title={campaign.name}
                >
                  {campaign.name}
                </div>
              ))}
              {campaignsOnDay.length > 3 && (
                <div className="text-[10px] text-slate-500">+{campaignsOnDay.length - 3}</div>
              )}
            </div>
          </div>
        );
        day = addDays(day, 1);
      }
      rows.push(
        <div key={day} className="grid grid-cols-7 gap-1">
          {days}
        </div>
      );
      days = [];
    }

    return <div className="space-y-1">{rows}</div>;
  };


  return (
    <div className="bg-white rounded-lg p-4">
      {renderHeader()}
      {renderDays()}
      {renderCells()}
    </div>
  );
}