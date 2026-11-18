import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { X, Plus, Link as LinkIcon, Loader2, Sparkles, Upload, ExternalLink } from 'lucide-react';
import { base44 } from '@/api/client';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { localServer } from '@/api/localServer';

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

// 체험단별 색깔 팔레트 (10색)
const CAMPAIGN_COLORS = [
  { label: '빨강',  value: '#ef4444' },
  { label: '주황',  value: '#f97316' },
  { label: '노랑',  value: '#eab308' },
  { label: '초록',  value: '#22c55e' },
  { label: '하늘',  value: '#06b6d4' },
  { label: '파랑',  value: '#3b82f6' },
  { label: '보라',  value: '#8b5cf6' },
  { label: '분홍',  value: '#ec4899' },
  { label: '민트',  value: '#14b8a6' },
  { label: '회색',  value: '#6b7280' },
];
const DEFAULT_PLATFORMS = ['리뷰노트', '디너의 여왕', '강남맛집'];
const STATIONS = [
  '강남', '역삼', '선릉', '신논현', '논현', '압구정', '청담',
  '홍대입구', '신촌', '이대', '합정', '상수', '망원',
  '건대입구', '성수', '뚝섬', '왕십리',
  '잠실', '신천', '종합운동장', '삼성',
  '신도림', '영등포', '구로', '신길',
  '사당', '방배', '서초', '교대', '남부터미널',
  '종로', '시청', '을지로', '충무로', '동대문',
  '명동', '회현', '서울역', '숙대입구', '삼각지',
  '이태원', '한남', '옥수', '약수',
  '신촌', '공덕', '마포', '용산',
  '강변', '구의', '광진', '잠실나루'
];

const STATION_COLORS = [
  { name: '기본', color: '#94a3b8' },
  { name: '회색', color: '#64748b' },
  { name: '갈색', color: '#92400e' },
  { name: '주황색', color: '#ea580c' },
  { name: '노란색', color: '#eab308' },
  { name: '초록색', color: '#16a34a' },
  { name: '파란색', color: '#2563eb' },
  { name: '보라색', color: '#9333ea' },
  { name: '분홍색', color: '#ec4899' },
  { name: '빨간색', color: '#dc2626' },
  { name: '1호선', color: '#0052A4' },
  { name: '2호선', color: '#00A84D' },
  { name: '3호선', color: '#EF7C1C' },
  { name: '4호선', color: '#00A5DE' },
  { name: '5호선', color: '#996CAC' },
  { name: '6호선', color: '#CD7C2F' },
  { name: '7호선', color: '#747F00' },
  { name: '8호선', color: '#E6186C' },
  { name: '9호선', color: '#BDB092' },
];

const SITE_TEMPLATES = {
  '리뷰노트': {
    name: '리뷰노트'
  },
  '레뷰': {
    name: '레뷰'
  },
  '딩동': {
    name: '딩동'
  }
};

export default function CampaignForm({ onSubmit, initialData, onCancel }) {
    const [formData, setFormData] = useState(initialData || {
      name: '',
      platform: '',
      review_deadline: '',
      provided_service: '',
      visit_address: '',
      nearby_stations: [],
      naver_place_url: '',
      available_days: [],
      available_time_start: '',
      available_time_end: '',
      scheduled_date: '',
      scheduled_time: '',
      same_day_reservation: false,
      visited: false,
      notes: '',
      additional_notes: '',
      campaign_link: '',
      keywords: [],
      images: [],
      review_completed: false,
      contact: '',
      color: '#6b7280',
    });
    const [keywordInput, setKeywordInput] = useState('');
    const [extractError, setExtractError] = useState('');
    const [urlInput, setUrlInput] = useState('');
    const [isExtracting, setIsExtracting] = useState(false);
    const [isUploadingImage, setIsUploadingImage] = useState(false);
    const [platforms, setPlatforms] = useState(DEFAULT_PLATFORMS);
    const [newPlatform, setNewPlatform] = useState('');
    const [stationInput, setStationInput] = useState('');
    const [stationColor, setStationColor] = useState('#94a3b8');

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const toggleDay = (day) => {
    const days = formData.available_days || [];
    if (days.includes(day)) {
      handleChange('available_days', days.filter(d => d !== day));
    } else {
      handleChange('available_days', [...days, day]);
    }
  };

  const addStation = () => {
    const text = stationInput.trim();
    if (!text) return;

    const stations = formData.nearby_stations || [];
    const newStation = { text, color: stationColor };
    handleChange('nearby_stations', [...stations, newStation]);
    setStationInput('');
  };

  const handleStationInputChange = (value) => {
    setStationInput(value);

    // 숫자 입력 시 자동으로 해당 호선 색깔 선택
    const lineColorMap = {
      '1': '#0052A4',
      '2': '#00A84D',
      '3': '#EF7C1C',
      '4': '#00A5DE',
      '5': '#996CAC',
      '6': '#CD7C2F',
      '7': '#747F00',
      '8': '#E6186C',
      '9': '#BDB092'
    };

    if (lineColorMap[value]) {
      setStationColor(lineColorMap[value]);
    }
  };

  const removeStation = (index) => {
    const stations = formData.nearby_stations || [];
    handleChange('nearby_stations', stations.filter((_, i) => i !== index));
  };

  const handleStationInputKeyPress = (e) => {
    if (e.key === ',') {
      e.preventDefault();
      addStation();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      addStation();
    }
  };

  const addPlatform = () => {
    if (newPlatform.trim() && !platforms.includes(newPlatform.trim())) {
      setPlatforms([...platforms, newPlatform.trim()]);
      setNewPlatform('');
    }
  };

  const addKeyword = () => {
    if (keywordInput.trim() && !formData.keywords?.includes(keywordInput.trim())) {
      handleChange('keywords', [...(formData.keywords || []), keywordInput.trim()]);
      setKeywordInput('');
    }
  };

  const removeKeyword = (keyword) => {
    handleChange('keywords', formData.keywords.filter(k => k !== keyword));
  };

  const handleImageUpload = async (file) => {
    if (!file) return;
    setIsUploadingImage(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      handleChange('images', [...(formData.images || []), file_url]);
    } finally {
      setIsUploadingImage(false);
    }
  };



  const formatTime = (value) => {
    const numbers = value.replace(/[^\d]/g, '');
    if (numbers.length <= 2) return numbers;
    return `${numbers.slice(0, 2)}:${numbers.slice(2, 4)}`;
  };

  const handleTimeChange = (field, value) => {
    const formatted = formatTime(value);
    handleChange(field, formatted);
  };

  const toggleWeekdays = (checked) => {
    const weekdays = ['월', '화', '수', '목', '금'];
    const currentDays = formData.available_days || [];
    if (checked) {
      const newDays = [...new Set([...currentDays, ...weekdays])];
      handleChange('available_days', newDays);
    } else {
      const filtered = currentDays.filter(d => !weekdays.includes(d));
      handleChange('available_days', filtered);
    }
  };

  const toggleWeekends = (checked) => {
    const weekends = ['토', '일'];
    const currentDays = formData.available_days || [];
    if (checked) {
      const newDays = [...new Set([...currentDays, ...weekends])];
      handleChange('available_days', newDays);
    } else {
      const filtered = currentDays.filter(d => !weekends.includes(d));
      handleChange('available_days', filtered);
    }
  };

  const isWeekdaysChecked = () => {
    const weekdays = ['월', '화', '수', '목', '금'];
    const currentDays = formData.available_days || [];
    return weekdays.every(d => currentDays.includes(d));
  };

  const isWeekendsChecked = () => {
    const weekends = ['토', '일'];
    const currentDays = formData.available_days || [];
    return weekends.every(d => currentDays.includes(d));
  };

  const removeImage = (index) => {
    handleChange('images', formData.images.filter((_, i) => i !== index));
  };

  const getWeekday = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return format(date, 'EEE', { locale: ko });
  };

  const extractFromUrl = async () => {
    if (!urlInput.trim()) return;

    setIsExtracting(true);
    setExtractError('');

    try {
      // 로컬 서버가 로그인된 브라우저로 페이지를 읽고 Claude로 정리한다 (n8n/ngrok 대체)
      const data = await localServer.importCampaign(urlInput.trim());
      setFormData(prev => ({
        ...prev,
        name: data.name || prev.name,
        platform: data.platform || prev.platform,
        category: data.category || prev.category,
        review_deadline: data.review_deadline || prev.review_deadline,
        provided_service: data.provided_service || prev.provided_service,
        visit_address: data.visit_address || prev.visit_address,
        contact: data.contact || prev.contact,
        available_days: data.available_days?.length ? data.available_days : prev.available_days,
        available_time_start: data.available_time_start || prev.available_time_start,
        available_time_end: data.available_time_end || prev.available_time_end,
        keywords: data.keywords?.length ? data.keywords : prev.keywords,
        campaign_link: data.campaign_link || prev.campaign_link,
      }));

      setUrlInput('');
    } catch (error) {
      console.error('에러 발생:', error);
      setExtractError(`자동 입력 실패: ${error.message}`);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="p-4 bg-orange-50 rounded-lg border border-orange-100">
        <Label className="text-sm font-medium flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-orange-500" />
          링크로 자동 입력
        </Label>

        <div className="flex gap-2">
          <Input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="체험단 링크를 붙여넣으세요"
            className="flex-1 border-orange-200"
            disabled={isExtracting}
          />
          <Button 
            type="button" 
            onClick={extractFromUrl}
            disabled={isExtracting || !urlInput.trim()}
            className="bg-orange-500 hover:bg-orange-600 text-white"
          >
            {isExtracting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                추출중
              </>
            ) : (
              <>
                <LinkIcon className="w-4 h-4 mr-2" />
                자동 입력
              </>
            )}
          </Button>
        </div>
        {extractError && <p className="text-sm text-red-600 mt-2">{extractError}</p>}
      </div>

      <div className="p-3 bg-orange-50 rounded-lg border border-orange-100 space-y-1.5">
        <Label className="text-sm font-medium text-orange-700">체험확정 날짜 및 시간</Label>
        <div className="flex gap-2 items-center">
          <Input
            type="date"
            value={formData.scheduled_date}
            onChange={(e) => handleChange('scheduled_date', e.target.value)}
            className="flex-1 bg-white"
          />
          <Input
            type="text"
            value={formData.scheduled_time}
            onChange={(e) => handleTimeChange('scheduled_time', e.target.value)}
            placeholder="00:00"
            className="w-32 bg-white"
            maxLength={5}
          />
        </div>
        <label className="flex items-center gap-2 pt-1 cursor-pointer">
          <Checkbox
            checked={!!formData.visited}
            onCheckedChange={(checked) => handleChange('visited', !!checked)}
          />
          <span className="text-sm text-orange-700">체험 다녀왔어요</span>
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-sm font-medium">체험단 이름</Label>
          <Input
            value={formData.name}
            onChange={(e) => handleChange('name', e.target.value)}
            placeholder="이름을 입력하세요"
            required
          />
        </div>

        {/* 체험단 색깔 */}
        <div className="space-y-1.5">
          <Label className="text-sm font-medium">색깔</Label>
          <div className="flex gap-2 flex-wrap">
            {CAMPAIGN_COLORS.map(({ label, value }) => (
              <button
                key={value}
                type="button"
                title={label}
                onClick={() => handleChange('color', value)}
                className={`w-7 h-7 rounded-full border-2 transition-transform ${
                  (formData.color || '#6b7280') === value
                    ? 'border-slate-800 scale-110'
                    : 'border-transparent hover:scale-105'
                }`}
                style={{ backgroundColor: value }}
              />
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-sm font-medium">체험단</Label>
          <div className="flex gap-2">
            <Select value={formData.platform} onValueChange={(v) => handleChange('platform', v)}>
              <SelectTrigger>
                <SelectValue placeholder="선택" />
              </SelectTrigger>
              <SelectContent>
                {platforms.map(platform => (
                  <SelectItem key={platform} value={platform}>{platform}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              value={newPlatform}
              onChange={(e) => setNewPlatform(e.target.value)}
              placeholder="추가"
              className="w-24"
            />
            <Button type="button" size="sm" onClick={addPlatform}>
              <Plus className="w-3 h-3" />
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-sm font-medium">리뷰 마감일</Label>
          <div className="flex gap-2 items-center">
            <Input
              type="date"
              value={formData.review_deadline}
              onChange={(e) => handleChange('review_deadline', e.target.value)}
              className="flex-1"
            />
            {formData.review_deadline && (
              <span className="text-sm text-slate-600 whitespace-nowrap">
                ({getWeekday(formData.review_deadline)})
              </span>
            )}
          </div>
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <Label className="text-sm font-medium">근처 역</Label>
          <div className="flex gap-2 items-start">
            <Input
              value={stationInput}
              onChange={(e) => handleStationInputChange(e.target.value)}
              onKeyDown={handleStationInputKeyPress}
              placeholder="역 이름 입력 후 쉼표(,) 또는 Enter"
              className="flex-1"
            />
            <div className="flex flex-col gap-1 bg-white border rounded-lg p-2 max-h-48 overflow-y-auto">
              {STATION_COLORS.map((item) => (
                <label
                  key={item.name}
                  className="flex items-center gap-2 cursor-pointer hover:bg-slate-50 px-2 py-1 rounded"
                >
                  <input
                    type="radio"
                    name="stationColor"
                    checked={stationColor === item.color}
                    onChange={() => setStationColor(item.color)}
                    className="sr-only"
                  />
                  <div
                    className="w-4 h-4 rounded"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-xs whitespace-nowrap">{item.name}</span>
                  {stationColor === item.color && (
                    <span className="ml-auto text-xs">✓</span>
                  )}
                </label>
              ))}
            </div>
            <Button type="button" size="sm" onClick={addStation} className="shrink-0">
              <Plus className="w-3 h-3" />
            </Button>
          </div>
          {formData.nearby_stations?.length > 0 && (
            <div className="flex gap-2 flex-wrap mt-2">
              {formData.nearby_stations.map((station, idx) => (
                <Badge
                  key={idx}
                  style={{ backgroundColor: station.color, color: '#fff' }}
                  className="cursor-pointer hover:opacity-80"
                  onClick={() => removeStation(idx)}
                >
                  #{station.text} <X className="w-3 h-3 ml-1" />
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <Label className="text-sm font-medium">방문 주소</Label>
          <Input
            value={formData.visit_address}
            onChange={(e) => handleChange('visit_address', e.target.value)}
            placeholder="주소를 입력하세요"
          />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <Label className="text-sm font-medium">네이버 지도 URL</Label>
          <Input
            value={formData.naver_place_url || ''}
            onChange={(e) => handleChange('naver_place_url', e.target.value)}
            placeholder="https://map.naver.com/p/entry/place/..."
          />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium">체험 가능 요일</Label>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="same-day"
                  checked={formData.same_day_reservation}
                  onCheckedChange={(checked) => handleChange('same_day_reservation', checked)}
                />
                <Label htmlFor="same-day" className="text-xs cursor-pointer">당일예약 가능</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="weekdays"
                  checked={isWeekdaysChecked()}
                  onCheckedChange={toggleWeekdays}
                />
                <Label htmlFor="weekdays" className="text-xs cursor-pointer">평일</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="weekends"
                  checked={isWeekendsChecked()}
                  onCheckedChange={toggleWeekends}
                />
                <Label htmlFor="weekends" className="text-xs cursor-pointer">주말</Label>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {DAYS.map(day => (
              <button
                key={day}
                type="button"
                onClick={() => toggleDay(day)}
                className={`w-9 h-9 rounded-full text-sm font-medium ${
                  formData.available_days?.includes(day)
                    ? 'bg-orange-500 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {day}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <Label className="text-sm font-medium">체험 가능 시간</Label>
          <div className="flex gap-2 items-center">
            <Input
              type="text"
              value={formData.available_time_start}
              onChange={(e) => handleTimeChange('available_time_start', e.target.value)}
              placeholder="00:00"
              className="w-32"
              maxLength={5}
            />
            <span className="text-slate-400">~</span>
            <Input
              type="text"
              value={formData.available_time_end}
              onChange={(e) => handleTimeChange('available_time_end', e.target.value)}
              placeholder="00:00"
              className="w-32"
              maxLength={5}
            />
          </div>
        </div>

      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-sm font-medium">제공 서비스/물품</Label>
          <Input
            value={formData.provided_service}
            onChange={(e) => handleChange('provided_service', e.target.value)}
            placeholder="예: 디저트 1인 세트"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-sm font-medium">체험단 링크</Label>
        <Input
          value={formData.campaign_link}
          onChange={(e) => handleChange('campaign_link', e.target.value)}
          placeholder="https://..."
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-sm font-medium">업체 전화번호</Label>
        <Input
          value={formData.contact || ''}
          onChange={(e) => handleChange('contact', e.target.value)}
          placeholder="전화번호를 입력하세요"
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-sm font-medium">추가 안내사항</Label>
        <Textarea
          value={formData.additional_notes}
          onChange={(e) => handleChange('additional_notes', e.target.value)}
          placeholder="추가 안내사항을 입력하세요"
          className="h-16"
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-sm font-medium">사진</Label>
        <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 rounded-lg p-3 cursor-pointer hover:bg-slate-50">
          <Upload className="w-4 h-4 text-slate-500" />
          <span className="text-sm text-slate-600">사진 추가</span>
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={(e) => {
              Array.from(e.target.files || []).forEach(file => {
                handleImageUpload(file);
              });
            }}
            disabled={isUploadingImage}
            className="hidden"
          />
        </label>
        {formData.images?.length > 0 && (
          <div className="grid grid-cols-3 gap-2 mt-2">
            {formData.images.map((img, idx) => (
              <div key={idx} className="relative group">
                <img src={img} alt={`사진 ${idx + 1}`} className="w-full h-20 object-cover rounded" />
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-3 justify-end pt-4 border-t">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            취소
          </Button>
        )}
        <Button type="submit" className="bg-orange-500 hover:bg-orange-600 text-white">
          저장하기
        </Button>
      </div>
    </form>
  );
}