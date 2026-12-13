import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { X, Plus, Link as LinkIcon, Loader2, Sparkles, Upload, FileText, Calendar, Clock, MapPin } from 'lucide-react';
import { base44 } from '@/api/client';
import { format, addDays } from 'date-fns';
import { ko } from 'date-fns/locale';
import { localServer } from '@/api/localServer';
import { getPlatformList, savePlatformList, getPlatformColor } from '@/lib/platformColors';

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

// 10색 컬러 팔레트
const CAMPAIGN_COLORS = [
  { label: '하늘',  value: '#06b6d4' },
  { label: '보라',  value: '#8b5cf6' },
  { label: '파랑',  value: '#3b82f6' },
  { label: '검정',  value: '#1e293b' },
  { label: '분홍',  value: '#ec4899' },
  { label: '주황',  value: '#f97316' },
  { label: '빨강',  value: '#ef4444' },
  { label: '초록',  value: '#22c55e' },
  { label: '노랑',  value: '#eab308' },
  { label: '회색',  value: '#6b7280' },
];

export default function CampaignForm({ onSubmit, initialData, onCancel }) {
  const [platforms, setPlatforms] = useState(getPlatformList());
  const [newPlatformName, setNewPlatformName] = useState('');
  const [newPlatformColor, setNewPlatformColor] = useState('#06b6d4');
  const [showAddPlatform, setShowAddPlatform] = useState(false);

  const initialPlatform = initialData?.platform || '';
  const initialColor = initialData?.color || (initialPlatform ? getPlatformColor(initialPlatform) : '#6b7280');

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
    color: initialColor,
  });

  const [inputMode, setInputMode] = useState('link'); // 'link' | 'text'
  const [urlInput, setUrlInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [keywordInput, setKeywordInput] = useState('');
  const [stationInput, setStationInput] = useState('');

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // 플랫폼 선택 시 자동으로 지정된 색상 할당
  const handlePlatformSelect = (platformName) => {
    const assignedColor = getPlatformColor(platformName);
    setFormData(prev => ({
      ...prev,
      platform: platformName,
      color: assignedColor || prev.color,
    }));
  };

  // 새 플랫폼(태그) 추가 및 색상 저장
  const handleAddPlatform = () => {
    const trimmed = newPlatformName.trim();
    if (!trimmed) return;
    const current = getPlatformList();
    if (!current.some(p => p.name === trimmed)) {
      const updated = [...current, { name: trimmed, color: newPlatformColor, label: trimmed }];
      savePlatformList(updated);
      setPlatforms(updated);
      handlePlatformSelect(trimmed);
    }
    setNewPlatformName('');
    setShowAddPlatform(false);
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
    handleChange('nearby_stations', [...stations, { text, color: '#00A84D' }]);
    setStationInput('');
  };

  const removeStation = (index) => {
    const stations = formData.nearby_stations || [];
    handleChange('nearby_stations', stations.filter((_, i) => i !== index));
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

  // 사진 업로드 (체험단별 고유 폴더에 분리 저장)
  const handleImageUpload = async (file) => {
    if (!file) return;
    setIsUploadingImage(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({
        file,
        campaignId: formData.id || 'draft',
      });
      handleChange('images', [...(formData.images || []), file_url]);
    } catch (err) {
      console.error('사진 업로드 실패:', err);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const removeImage = (index) => {
    handleChange('images', formData.images.filter((_, i) => i !== index));
  };

  const formatTime = (value) => {
    const numbers = value.replace(/[^\d]/g, '');
    if (numbers.length <= 2) return numbers;
    return `${numbers.slice(0, 2)}:${numbers.slice(2, 4)}`;
  };

  const handleTimeChange = (field, value) => {
    handleChange(field, formatTime(value));
  };

  // 애플 미리알림 텍스트 자동 파싱 (예: "11/25 14:00" or "11월 25일 14:00")
  const parseQuickSchedule = (text) => {
    if (!text) return;
    const now = new Date();
    const year = now.getFullYear();

    const dateMatch = text.match(/(\d{1,2})[월\/\-\.]\s*(\d{1,2})[일]?/);
    if (dateMatch) {
      const month = dateMatch[1].padStart(2, '0');
      const day = dateMatch[2].padStart(2, '0');
      handleChange('scheduled_date', `${year}-${month}-${day}`);
    }

    const timeMatch = text.match(/(\d{1,2}):(\d{2})/);
    if (timeMatch) {
      const hour = timeMatch[1].padStart(2, '0');
      const min = timeMatch[2];
      handleChange('scheduled_time', `${hour}:${min}`);
    } else {
      const korTimeMatch = text.match(/(오전|오후)?\s*(\d{1,2})시\s*(\d{1,2})?분?/);
      if (korTimeMatch) {
        let h = parseInt(korTimeMatch[2], 10);
        if (korTimeMatch[1] === '오후' && h < 12) h += 12;
        if (korTimeMatch[1] === '오전' && h === 12) h = 0;
        const m = korTimeMatch[3] ? korTimeMatch[3].padStart(2, '0') : '00';
        handleChange('scheduled_time', `${String(h).padStart(2, '0')}:${m}`);
      }
    }
  };

  // AI 자동 입력 (링크 또는 텍스트 복사본)
  const handleAutoExtract = async () => {
    const payload = inputMode === 'link' ? { url: urlInput.trim() } : { text: textInput.trim() };
    if (!payload.url && !payload.text) return;

    setIsExtracting(true);
    setExtractError('');

    try {
      const data = await localServer.importCampaign(payload);
      const matchedPlatform = data.platform || formData.platform;
      const assignedColor = getPlatformColor(matchedPlatform);

      setFormData(prev => ({
        ...prev,
        name: data.name || prev.name,
        platform: matchedPlatform || prev.platform,
        category: data.category || prev.category,
        review_deadline: data.review_deadline || prev.review_deadline,
        provided_service: data.provided_service || prev.provided_service,
        visit_address: data.visit_address || prev.visit_address,
        naver_place_url: data.naver_place_url || prev.naver_place_url,
        nearby_stations: data.nearby_stations?.length ? data.nearby_stations : prev.nearby_stations,
        contact: data.contact || prev.contact,
        available_days: data.available_days?.length ? data.available_days : prev.available_days,
        available_time_start: data.available_time_start || prev.available_time_start,
        available_time_end: data.available_time_end || prev.available_time_end,
        keywords: data.keywords?.length ? data.keywords : prev.keywords,
        campaign_link: data.campaign_link || prev.campaign_link,
        color: assignedColor || prev.color,
      }));

      setUrlInput('');
      setTextInput('');
    } catch (error) {
      console.error('자동 입력 에러:', error);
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
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* 1. 링크 및 텍스트로 자동 입력 영역 */}
      <div className="p-3.5 bg-gradient-to-r from-orange-50/80 to-amber-50/80 rounded-xl border border-orange-200">
        <div className="flex items-center justify-between mb-2">
          <Label className="text-xs font-bold flex items-center gap-1.5 text-orange-900">
            <Sparkles className="w-4 h-4 text-orange-600" />
            링크 및 텍스트로 자동 입력
          </Label>
          <div className="flex bg-white/90 border border-orange-200 rounded-lg p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setInputMode('link')}
              className={`px-2 py-0.5 rounded-md font-medium transition ${
                inputMode === 'link' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LinkIcon className="w-3 h-3 inline mr-1" />
              링크
            </button>
            <button
              type="button"
              onClick={() => setInputMode('text')}
              className={`px-2 py-0.5 rounded-md font-medium transition ${
                inputMode === 'text' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3 h-3 inline mr-1" />
              텍스트 붙여넣기
            </button>
          </div>
        </div>

        {inputMode === 'link' ? (
          <div className="flex gap-2">
            <Input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="체험단 링크를 붙여넣으세요"
              className="flex-1 bg-white border-orange-200 text-xs h-9"
              disabled={isExtracting}
            />
            <Button
              type="button"
              onClick={handleAutoExtract}
              disabled={isExtracting || !urlInput.trim()}
              className="bg-orange-500 hover:bg-orange-600 text-white text-xs h-9 px-3"
            >
              {isExtracting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Sparkles className="w-3.5 h-3.5 mr-1" />}
              자동 입력
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <Textarea
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="로그인이 필요해서 링크로 안 열릴 땐, 체험단 페이지의 텍스트(제목, 주소, 미션 등)를 그대로 복사해서 여기에 붙여넣으세요!"
              className="bg-white border-orange-200 text-xs h-20"
              disabled={isExtracting}
            />
            <Button
              type="button"
              onClick={handleAutoExtract}
              disabled={isExtracting || !textInput.trim()}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white text-xs h-8"
            >
              {isExtracting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Sparkles className="w-3.5 h-3.5 mr-1" />}
              텍스트로 정보 자동 추출 & 지도 검색
            </Button>
          </div>
        )}
        {extractError && <p className="text-xs text-rose-600 mt-2 font-medium">{extractError}</p>}
      </div>

      {/* 2. 체험확정 날짜 및 시간 (2x2 빠른 선택 + 직접 입력) */}
      <div className="p-3.5 bg-orange-50/60 rounded-xl border border-orange-200/90 space-y-2.5">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-bold text-orange-950 flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-orange-600" />
            체험확정 날짜 및 시간
          </Label>
          <label className="flex items-center gap-1.5 cursor-pointer select-none">
            <Checkbox
              checked={!!formData.visited}
              onCheckedChange={(checked) => handleChange('visited', !!checked)}
            />
            <span className="text-xs font-semibold text-orange-800">체험 완료</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* 왼쪽: 2x2 빠른 캘린더 날짜 선택 & 미리알림 파서 */}
          <div className="space-y-1.5">
            <span className="text-[11px] text-slate-500 font-medium">빠른 선택 (2×2)</span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => handleChange('scheduled_date', format(new Date(), 'yyyy-MM-dd'))}
                className="px-2 py-1.5 rounded-lg border border-orange-200 bg-white hover:bg-orange-100/70 text-xs font-semibold text-slate-700 transition"
              >
                오늘 ({format(new Date(), 'M/d')})
              </button>
              <button
                type="button"
                onClick={() => handleChange('scheduled_date', format(addDays(new Date(), 1), 'yyyy-MM-dd'))}
                className="px-2 py-1.5 rounded-lg border border-orange-200 bg-white hover:bg-orange-100/70 text-xs font-semibold text-slate-700 transition"
              >
                내일 ({format(addDays(new Date(), 1), 'M/d')})
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  const sat = addDays(d, (6 - d.getDay() + 7) % 7);
                  handleChange('scheduled_date', format(sat, 'yyyy-MM-dd'));
                }}
                className="px-2 py-2.5 sm:py-1.5 rounded-lg border border-blue-200 bg-white hover:bg-blue-50 text-xs font-semibold text-blue-700 transition"
              >
                이번주 토 ({format(addDays(new Date(), (6 - new Date().getDay() + 7) % 7), 'M/d')})
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  const sun = addDays(d, (7 - d.getDay() + 7) % 7);
                  handleChange('scheduled_date', format(sun, 'yyyy-MM-dd'));
                }}
                className="px-2 py-2.5 sm:py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-600 transition"
              >
                이번주 일 ({format(addDays(new Date(), (7 - new Date().getDay() + 7) % 7), 'M/d')})
              </button>
            </div>

            {/* 미리알림 텍스트 파싱 입력창 */}
            <div className="pt-0.5">
              <Input
                placeholder="미리알림 텍스트 복사 붙여넣기 (예: 11/25 14:00)"
                className="h-7 text-[11px] bg-white border-orange-200"
                onChange={(e) => parseQuickSchedule(e.target.value)}
              />
            </div>
          </div>

          {/* 오른쪽: 직접 날짜 및 시간 입력 */}
          <div className="space-y-2">
            <div>
              <span className="text-[11px] text-slate-500 font-medium block mb-1">날짜 직접 지정</span>
              <Input
                type="date"
                value={formData.scheduled_date || ''}
                onChange={(e) => handleChange('scheduled_date', e.target.value)}
                className="bg-white h-8 text-xs border-orange-200"
              />
            </div>
            <div>
              <span className="text-[11px] text-slate-500 font-medium block mb-1">시간 직접 지정</span>
              <div className="flex gap-1.5 items-center">
                <Input
                  type="text"
                  value={formData.scheduled_time || ''}
                  onChange={(e) => handleTimeChange('scheduled_time', e.target.value)}
                  placeholder="14:00"
                  className="w-24 bg-white h-8 text-xs border-orange-200"
                  maxLength={5}
                />
                <div className="flex gap-1 flex-wrap">
                  {['12:00', '14:00', '18:00', '19:00'].map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleChange('scheduled_time', t)}
                      className="px-1.5 py-0.5 rounded text-[10px] bg-white border border-slate-200 text-slate-700 hover:bg-orange-100/70"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. 기본 정보 (이름, 플랫폼, 색상) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">체험단 이름 *</Label>
          <Input
            value={formData.name}
            onChange={(e) => handleChange('name', e.target.value)}
            placeholder="가게 또는 체험단 이름을 입력하세요"
            required
            className="h-9 text-xs"
          />
        </div>

        {/* 플랫폼 선택 및 색상 자동 연계 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold text-slate-700">체험단 플랫폼</Label>
            <button
              type="button"
              onClick={() => setShowAddPlatform(!showAddPlatform)}
              className="text-[11px] text-orange-600 hover:underline flex items-center gap-0.5"
            >
              <Plus className="w-3 h-3" /> 새 플랫폼 추가
            </button>
          </div>

          <Select value={formData.platform} onValueChange={handlePlatformSelect}>
            <SelectTrigger className="h-9 text-xs bg-white">
              <SelectValue placeholder="플랫폼 선택 (자동 색상 반영)" />
            </SelectTrigger>
            <SelectContent>
              {platforms.map(p => (
                <SelectItem key={p.name} value={p.name}>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                    <span>{p.name}</span>
                    <span className="text-[10px] text-slate-400">({p.label || '색상'})</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* 새 플랫폼 추가 인라인 박스 */}
          {showAddPlatform && (
            <div className="p-2.5 bg-slate-50 border rounded-lg space-y-2 mt-1">
              <div className="flex gap-2">
                <Input
                  value={newPlatformName}
                  onChange={(e) => setNewPlatformName(e.target.value)}
                  placeholder="플랫폼 이름 (예: 데일리뷰)"
                  className="h-7 text-xs flex-1 bg-white"
                />
                <Button type="button" size="sm" onClick={handleAddPlatform} className="h-7 text-xs bg-slate-900 text-white">
                  추가
                </Button>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500">지정 색상:</span>
                {CAMPAIGN_COLORS.map(c => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setNewPlatformColor(c.value)}
                    className={`w-4 h-4 rounded-full border ${newPlatformColor === c.value ? 'ring-2 ring-slate-800' : ''}`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 커스텀 색상 팔레트 (플랫폼 기본 색상에서 자유롭게 변경 가능) */}
        <div className="space-y-1.5 md:col-span-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold text-slate-700">체험단 테마 색상</Label>
            <span className="text-[11px] text-slate-500">
              플랫폼에 맞춰 자동 지정되며, 여기서 언제든 변경 가능합니다
            </span>
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            {CAMPAIGN_COLORS.map(({ label, value }) => (
              <button
                key={value}
                type="button"
                title={label}
                onClick={() => handleChange('color', value)}
                className={`w-7 h-7 rounded-full border-2 transition-transform flex items-center justify-center ${
                  formData.color === value ? 'border-slate-900 scale-110 shadow-sm' : 'border-white hover:scale-105'
                }`}
                style={{ backgroundColor: value }}
              >
                {formData.color === value && <span className="text-white text-xs font-black">✓</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">리뷰 마감일</Label>
          <Input
            type="date"
            value={formData.review_deadline || ''}
            onChange={(e) => handleChange('review_deadline', e.target.value)}
            className="h-9 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">제공 서비스/물품</Label>
          <Input
            value={formData.provided_service || ''}
            onChange={(e) => handleChange('provided_service', e.target.value)}
            placeholder="예: 3만원 식사권 / 파스타 2인"
            className="h-9 text-xs"
          />
        </div>
      </div>

      {/* 4. 위치 및 지도 링크 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">방문 주소</Label>
          <Input
            value={formData.visit_address || ''}
            onChange={(e) => handleChange('visit_address', e.target.value)}
            placeholder="가게 주소를 입력하세요"
            className="h-9 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">네이버 지도 URL</Label>
          <Input
            value={formData.naver_place_url || ''}
            onChange={(e) => handleChange('naver_place_url', e.target.value)}
            placeholder="https://map.naver.com/p/entry/place/..."
            className="h-9 text-xs"
          />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <Label className="text-xs font-semibold text-slate-700">근처 역</Label>
          <div className="flex gap-2">
            <Input
              value={stationInput}
              onChange={(e) => setStationInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addStation(); } }}
              placeholder="역 이름 입력 후 Enter (예: 신림, 강남)"
              className="h-8 text-xs flex-1"
            />
            <Button type="button" size="sm" onClick={addStation} className="h-8 text-xs">
              추가
            </Button>
          </div>
          {formData.nearby_stations?.length > 0 && (
            <div className="flex gap-1.5 flex-wrap mt-1.5">
              {formData.nearby_stations.map((st, idx) => (
                <Badge
                  key={idx}
                  className="cursor-pointer text-xs"
                  style={{ backgroundColor: st.color || '#00A84D', color: '#fff' }}
                  onClick={() => removeStation(idx)}
                >
                  #{st.text} <X className="w-3 h-3 ml-1" />
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 5. 체험 가능 요일 및 시간 */}
      <div className="space-y-1.5 pt-1">
        <Label className="text-xs font-semibold text-slate-700">체험 가능 요일</Label>
        <div className="flex gap-1.5 flex-wrap">
          {DAYS.map(day => (
            <button
              key={day}
              type="button"
              onClick={() => toggleDay(day)}
              className={`w-8 h-8 rounded-full text-xs font-bold transition ${
                formData.available_days?.includes(day)
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {day}
            </button>
          ))}
        </div>
      </div>

      {/* 6. 사진 (체험단별 저장) */}
      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-semibold text-slate-700">사진 보관함</Label>
          <span className="text-[11px] text-slate-400">체험단별 고유 폴더에 안전하게 보관됩니다</span>
        </div>
        <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 rounded-xl p-3 cursor-pointer hover:bg-slate-50 transition">
          <Upload className="w-4 h-4 text-slate-500" />
          <span className="text-xs text-slate-600 font-medium">사진 추가하기</span>
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={(e) => {
              Array.from(e.target.files || []).forEach(file => handleImageUpload(file));
            }}
            disabled={isUploadingImage}
            className="hidden"
          />
        </label>
        {formData.images?.length > 0 && (
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 mt-2">
            {formData.images.map((img, idx) => (
              <div key={idx} className="relative group aspect-square rounded-lg overflow-hidden border">
                <img src={img} alt={`사진 ${idx + 1}`} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="absolute top-1 right-1 bg-red-600 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition shadow-sm"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-2 justify-end pt-3 border-t">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} className="h-9 text-xs">
            취소
          </Button>
        )}
        <Button type="submit" className="bg-orange-500 hover:bg-orange-600 text-white h-9 text-xs font-semibold px-4">
          저장하기
        </Button>
      </div>
    </form>
  );
}
