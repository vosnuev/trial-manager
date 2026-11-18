import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { CHANNELS, channelOf, isBlog } from '@/components/campaign/ChannelBadge';
import { localServer } from '@/api/localServer';
import { X, MapPin, Calendar, Clock, Phone, ExternalLink, Link as LinkIcon, PenLine, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';


export default function CampaignDetail({ campaign, onClose, onOpenBlog, onChangeChannel, onUpdate }) {
  const [scheduledDate, setScheduledDate] = useState(campaign?.scheduled_date || '');
  const [scheduledTime, setScheduledTime] = useState(campaign?.scheduled_time || '');
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [savingVisited, setSavingVisited] = useState(false);
  const [mapUrl, setMapUrl] = useState(campaign?.naver_place_url || campaign?.map_url || '');
  const [savingMap, setSavingMap] = useState(false);
  const [mapError, setMapError] = useState('');
  const [pointReward, setPointReward] = useState(campaign?.mission?.point_reward ?? '');
  const [savingPoint, setSavingPoint] = useState(false);

  useEffect(() => {
    setPointReward(campaign?.mission?.point_reward ?? '');
  }, [campaign?.id, campaign?.mission?.point_reward]);

  useEffect(() => {
    setMapUrl(campaign?.naver_place_url || campaign?.map_url || '');
  }, [campaign?.id, campaign?.naver_place_url, campaign?.map_url]);

  useEffect(() => {
    setScheduledDate(campaign?.scheduled_date || '');
    setScheduledTime(campaign?.scheduled_time || '');
  }, [campaign?.id, campaign?.scheduled_date, campaign?.scheduled_time]);

  if (!campaign) return null;

  const saveSchedule = async () => {
    setSavingSchedule(true);
    try {
      await onUpdate?.({ scheduled_date: scheduledDate || null, scheduled_time: scheduledTime || null });
    } finally {
      setSavingSchedule(false);
    }
  };

  const clearSchedule = async () => {
    setScheduledDate('');
    setScheduledTime('');
    setSavingSchedule(true);
    try {
      await onUpdate?.({ scheduled_date: null, scheduled_time: null });
    } finally {
      setSavingSchedule(false);
    }
  };

  const toggleVisited = async (checked) => {
    setSavingVisited(true);
    try {
      await onUpdate?.({ visited: !!checked });
    } finally {
      setSavingVisited(false);
    }
  };

  const savePointReward = async () => {
    setSavingPoint(true);
    try {
      const n = pointReward === '' ? null : Number(pointReward);
      await onUpdate?.({ mission: { ...(campaign.mission || {}), point_reward: n } });
    } finally {
      setSavingPoint(false);
    }
  };

  const saveMapUrl = async () => {
    const url = mapUrl.trim();
    setSavingMap(true);
    setMapError('');
    try {
      if (!url) {
        await onUpdate?.({ naver_place_url: null });
        return;
      }
      let patch = { naver_place_url: url };
      try {
        // 네이버 지도 페이지에서 주소·영업시간·편의시설·SNS링크를 가져와 같이 저장한다
        const info = await localServer.placeInfo(url);
        patch = { ...patch, place_info: info };
        if (info.address) patch.visit_address = info.address;
        if (info.station_exit && !(campaign.nearby_stations?.length)) {
          patch.nearby_stations = [{ text: info.station_exit, color: '#94a3b8' }];
        }
      } catch (e) {
        // 지도 URL 저장은 그대로 진행하고, 부가정보 가져오기 실패만 알린다
        setMapError(`가게 정보를 가져오지 못했어요: ${e.message}`);
      }
      await onUpdate?.(patch);
    } finally {
      setSavingMap(false);
    }
  };


  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return format(date, 'yyyy년 M월 d일 (EEE)', { locale: ko });
  };


  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardHeader>
          <div className="flex justify-between items-start">
            <CardTitle className="text-xl">{campaign.name}</CardTitle>
            <Button size="icon" variant="ghost" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          {campaign.category && (
            <Badge className="w-fit">{campaign.category}</Badge>
          )}
        </CardHeader>


        <CardContent className="space-y-4">
          <div className="p-3 bg-orange-50 rounded-lg border border-orange-100 space-y-2">
            <div className="text-sm font-medium text-orange-700">체험확정 날짜 및 시간</div>
            <div className="flex gap-2 items-center">
              <Input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)}
                className="flex-1 bg-white" />
              <Input type="text" value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)}
                placeholder="00:00" className="w-24 bg-white" maxLength={5} />
            </div>
            <div className="flex gap-2">
              <Button size="sm" className="bg-orange-500 hover:bg-orange-600" disabled={savingSchedule}
                onClick={saveSchedule}>
                저장
              </Button>
              {campaign.scheduled_date && (
                <Button size="sm" variant="outline" disabled={savingSchedule} onClick={clearSchedule}>
                  날짜 지우기
                </Button>
              )}
            </div>
            <label className="flex items-center gap-2 pt-1 cursor-pointer">
              <Checkbox checked={!!campaign.visited} disabled={savingVisited}
                onCheckedChange={toggleVisited} />
              <span className="text-sm text-orange-700">체험 다녀왔어요</span>
            </label>
          </div>

          {campaign.images?.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {campaign.images.map((img, idx) => (
                <img
                  key={idx}
                  src={img}
                  alt={`${campaign.name} ${idx + 1}`}
                  className="w-full h-40 object-cover rounded-lg"
                />
              ))}
            </div>
          )}


          {campaign.review_deadline && (
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-slate-500" />
              <div>
                <div className="text-sm text-slate-500">리뷰 마감일</div>
                <div className="font-medium">{formatDate(campaign.review_deadline)}</div>
              </div>
            </div>
          )}


          {campaign.available_days?.length > 0 && (
            <div className="flex items-start gap-2">
              <Clock className="w-5 h-5 text-slate-500 mt-1" />
              <div>
                <div className="text-sm text-slate-500">체험 가능 시간</div>
                <div className="flex gap-2 mt-1">
                  {['일', '월', '화', '수', '목', '금', '토']
                    .filter(day => campaign.available_days.includes(day))
                    .map(day => (
                      <Badge key={day} variant="outline">{day}</Badge>
                    ))}
                </div>
                {(campaign.available_time_start || campaign.available_time_end) && (
                  <div className="mt-1 text-sm">
                    {campaign.available_time_start} - {campaign.available_time_end}
                  </div>
                )}
              </div>
            </div>
          )}


          {campaign.visit_address && (
            <div className="flex items-start gap-2">
              <MapPin className="w-5 h-5 text-slate-500 mt-1" />
              <div>
                <div className="text-sm text-slate-500">방문 주소</div>
                <div>{campaign.visit_address}</div>
              </div>
            </div>
          )}


          {campaign.nearby_stations?.length > 0 && (
            <div className="flex items-start gap-2">
              <MapPin className="w-5 h-5 text-slate-500 mt-1" />
              <div>
                <div className="text-sm text-slate-500 mb-1">근처 역</div>
                <div className="flex gap-2 flex-wrap">
                  {campaign.nearby_stations.map((station, idx) => (
                    <Badge 
                      key={idx} 
                      style={{ backgroundColor: station.color || '#3b82f6', color: '#fff' }}
                    >
                      #{station.text || station}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}


          {campaign.contact && (
            <div className="flex items-center gap-2">
              <Phone className="w-5 h-5 text-slate-500" />
              <div>
                <div className="text-sm text-slate-500">연락처</div>
                <div>{campaign.contact}</div>
              </div>
            </div>
          )}


          {campaign.provided_service && (
            <div>
              <div className="text-sm text-slate-500 mb-1">제공 서비스</div>
              <div>{campaign.provided_service}</div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-sm font-medium text-slate-500">포인트 보상</div>
            <div className="flex gap-2 items-center">
              <Input type="number" value={pointReward}
                onChange={(e) => setPointReward(e.target.value)}
                placeholder="예: 5000 (포인트로 주는 체험단이면 입력)" className="flex-1" />
              <span className="text-sm text-slate-500">원</span>
              <Button size="sm" disabled={savingPoint} onClick={savePointReward}>저장</Button>
            </div>
            {campaign.mission?.point_reward > 0 && (
              <Badge className="bg-amber-100 text-amber-700 border-amber-200">
                💰 포인트 {Number(campaign.mission.point_reward).toLocaleString()}원
              </Badge>
            )}
          </div>


          {campaign.notes && (
            <div>
              <div className="text-sm text-slate-500 mb-1">주의사항</div>
              <div className="text-sm">{campaign.notes}</div>
            </div>
          )}


          {campaign.additional_notes && (
            <div>
              <div className="text-sm text-slate-500 mb-1">추가 안내사항</div>
              <div className="text-sm">{campaign.additional_notes}</div>
            </div>
          )}


          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-500">리뷰 채널</span>
            <select className="border rounded px-2 py-1" value={channelOf(campaign)}
              onChange={(e) => onChangeChannel?.(e.target.value)}>
              {CHANNELS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </div>
          {onOpenBlog && isBlog(campaign) && (
            <Button className="w-full bg-orange-500 hover:bg-orange-600" onClick={onOpenBlog}>
              <PenLine className="w-4 h-4 mr-2" />
              블로그 작업 (사진·느낀점·초안·발행)
            </Button>
          )}
          {!isBlog(campaign) && (
            <p className="text-sm text-slate-500 bg-slate-50 rounded p-2">릴스·클립 자동화는 아직 보류 중이에요. 목록과 일정 관리만 돼요.</p>
          )}

          <div className="pt-4 border-t space-y-1.5">
            <div className="text-sm font-medium text-slate-500">네이버 지도 URL</div>
            <div className="flex gap-2">
              <Input value={mapUrl} onChange={(e) => setMapUrl(e.target.value)}
                placeholder="https://map.naver.com/p/entry/place/..." className="flex-1" />
              <Button size="sm" disabled={savingMap} onClick={saveMapUrl}>
                {savingMap ? '가져오는 중…' : '저장'}
              </Button>
              {(campaign.naver_place_url || campaign.map_url) && (
                <Button variant="outline" size="icon"
                  onClick={() => window.open(campaign.naver_place_url || campaign.map_url, '_blank')}>
                  <ExternalLink className="w-4 h-4" />
                </Button>
              )}
            </div>
            {mapError && <p className="text-xs text-red-600">{mapError}</p>}
            {campaign.place_info && (
              <div className="text-xs text-slate-500 space-y-1 bg-slate-50 rounded p-2">
                {campaign.place_info.hours && <div>영업시간: {campaign.place_info.hours}</div>}
                {campaign.place_info.station_exit && <div>{campaign.place_info.station_exit}</div>}
                <div className="flex gap-1 flex-wrap">
                  {[['group', '단체'], ['takeout', '포장'], ['wifi', '무선인터넷'], ['reservation', '예약'],
                    ['kids', '유아'], ['wheelchair', '휠체어'], ['delivery', '배달']]
                    .filter(([key]) => campaign.place_info[key])
                    .map(([key, label]) => <Badge key={key} variant="outline" className="text-xs">{label}</Badge>)}
                </div>
                {campaign.place_info.links?.length > 0 && (
                  <div className="flex gap-2 flex-wrap">
                    {campaign.place_info.links.map((l, i) => (
                      <a key={i} href={l.url} target="_blank" rel="noreferrer" className="text-blue-600 underline">
                        {l.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-2">
            {campaign.campaign_link && (
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => window.open(campaign.campaign_link, '_blank')}
              >
                <LinkIcon className="w-4 h-4 mr-2" />
                체험단 링크
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}