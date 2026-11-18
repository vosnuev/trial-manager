import React from 'react';
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Calendar, Clock, Phone, ExternalLink, Pencil, Trash2, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';


import BlogStatusBadge from '@/components/blog/BlogStatusBadge';
import ChannelBadge, { channelOf, isBlog } from '@/components/campaign/ChannelBadge';

export default function CampaignCard({ campaign, onEdit, onDelete, onClick }) {
  const campaignColor = campaign.color || '#6b7280';
  const isDone = !!campaign.visited;

  const getWeekday = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return format(date, 'EEE', { locale: ko });
  };


  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return format(date, 'M/d', { locale: ko });
  };


  return (
    <Card
      className={`hover:shadow-md transition-shadow cursor-pointer group relative overflow-hidden ${isDone ? 'opacity-55' : ''}`}
      onClick={onClick}
    >
      {/* 체험단 색상 왼쪽 세로 바 */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1 rounded-l"
        style={{ backgroundColor: campaignColor }}
      />
      <CardHeader className="pb-1 pt-3">
        <div className="flex justify-between items-start gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              {campaign.nearby_stations?.length > 0 && (
                <div className="flex gap-0.5 shrink-0">
                  {campaign.nearby_stations.slice(0, 3).map((station, idx) => (
                    <div
                      key={idx}
                      className="w-1 h-5 rounded-sm"
                      style={{ backgroundColor: station.color || '#94a3b8' }}
                    />
                  ))}
                </div>
              )}
              <h3 className="font-semibold text-base line-clamp-1">{campaign.name}</h3>
              <ChannelBadge channel={channelOf(campaign)} />
              {isBlog(campaign) && <BlogStatusBadge status={campaign.blog_status} />}
              {campaign.visited && (
                <Badge className="bg-green-100 text-green-700 border-green-200 gap-1">
                  <CheckCircle2 className="w-3 h-3" />체험완료
                </Badge>
              )}
            </div>
            {campaign.provided_service && (
              <p className="text-sm text-slate-600 mt-0.5 line-clamp-1">{campaign.provided_service}</p>
            )}
          </div>
          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(campaign);
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-red-500 hover:text-red-600"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(campaign.id);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardHeader>


      <CardContent className="space-y-1.5 text-sm pt-1 pb-3">
        {campaign.review_deadline && (
          <div className="flex items-center justify-between gap-2 text-slate-600">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              <span>마감: {formatDate(campaign.review_deadline)} ({getWeekday(campaign.review_deadline)})</span>
            </div>
            {campaign.nearby_stations?.length > 0 && (
              <div className="flex gap-1 flex-wrap justify-end">
                {campaign.nearby_stations.slice(0, 3).map((station, idx) => {
                  const text = station.text || station;
                  const shortText = text.length > 3 ? text.slice(0, 3) : text;
                  return (
                    <Badge 
                      key={idx} 
                      style={{ backgroundColor: station.color || '#94a3b8', color: '#fff' }}
                      className="text-xs px-1.5 py-0"
                    >
                      #{shortText}
                    </Badge>
                  );
                })}
              </div>
            )}
          </div>
        )}


        {campaign.scheduled_date && (
          <div className="flex items-center gap-2 text-orange-600 font-medium">
            <Calendar className="w-4 h-4" />
            <span>확정: {formatDate(campaign.scheduled_date)} {campaign.scheduled_time || ''}</span>
          </div>
        )}


        {campaign.available_days?.length > 0 && (
          <div className="flex items-center gap-2 text-slate-600">
            <Clock className="w-4 h-4" />
            <div className="flex gap-1 flex-wrap">
              {['일', '월', '화', '수', '목', '금', '토']
                .filter(day => campaign.available_days.includes(day))
                .map(day => (
                  <span key={day} className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">{day}</span>
                ))}
              {(campaign.available_time_start || campaign.available_time_end) && (
                <span className="text-xs">
                  {campaign.available_time_start} - {campaign.available_time_end}
                </span>
              )}
            </div>
          </div>
        )}




        {(campaign.naver_place_url || campaign.map_url) && (
          <Button
            variant="outline"
            size="sm"
            className="w-full mt-2"
            onClick={(e) => {
              e.stopPropagation();
              window.open(campaign.naver_place_url || campaign.map_url, '_blank');
            }}
          >
            <ExternalLink className="w-3.5 h-3.5 mr-1" />
            네이버 지도
          </Button>
        )}
      </CardContent>
    </Card>
  );
}