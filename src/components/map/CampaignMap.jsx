import React, { useState, useEffect, useRef } from 'react';
import { Map, Polyline, CustomOverlayMap, useKakaoLoader } from 'react-kakao-maps-sdk';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, Route, RotateCcw, GripVertical, CheckCircle2, Circle, ExternalLink, X, Focus } from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

const KAKAO_KEY = import.meta.env.VITE_KAKAO_JS_KEY;

export default function CampaignMap({ campaigns = [], onRouteChange, onSelectCampaign }) {
  const [routeOrder, setRouteOrder] = useState([]);
  const [showRoute, setShowRoute] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'unvisited' | 'visited'
  const mapRef = useRef(null);

  // Kakao SDK 로드
  const [loaderError, loaderLoading] = useKakaoLoader({
    appkey: KAKAO_KEY,
    libraries: ['services', 'clusterer', 'drawing'],
  });

  const campaignsWithCoords = campaigns.filter(c => c.latitude && c.longitude);

  const filteredCampaigns = campaignsWithCoords.filter(c => {
    const isDone = !!c.visited;
    if (filterMode === 'unvisited') return !isDone;
    if (filterMode === 'visited') return isDone;
    return true;
  });

  useEffect(() => {
    setRouteOrder(campaignsWithCoords.map(c => c.id));
  }, [campaigns]);

  // 지도 범위 재조정 (모든 마커가 보이도록 자동 맞춤)
  const fitBounds = () => {
    if (!mapRef.current || filteredCampaigns.length === 0 || !window.kakao) return;
    const bounds = new window.kakao.maps.LatLngBounds();
    filteredCampaigns.forEach(c => {
      bounds.extend(new window.kakao.maps.LatLng(c.latitude, c.longitude));
    });
    mapRef.current.setBounds(bounds);
  };

  useEffect(() => {
    if (filteredCampaigns.length > 0 && mapRef.current) {
      fitBounds();
    }
  }, [filteredCampaigns.length, filterMode]);

  if (!KAKAO_KEY || KAKAO_KEY === 'your-kakao-javascript-key') {
    return (
      <Card className="p-8">
        <div className="text-center text-slate-500">
          <MapPin className="w-12 h-12 mx-auto mb-3 text-slate-300" />
          <p className="font-semibold text-slate-800">Kakao Maps 키가 설정되지 않았습니다</p>
          <p className="text-sm mt-1">.env 파일 또는 Vercel 환경변수에 <code className="bg-slate-100 px-1 py-0.5 rounded text-orange-600 font-mono">VITE_KAKAO_JS_KEY</code>를 등록하세요.</p>
        </div>
      </Card>
    );
  }

  if (loaderLoading) {
    return (
      <Card className="p-8">
        <div className="flex items-center justify-center gap-3 text-slate-500">
          <div className="w-5 h-5 border-2 border-slate-300 border-t-orange-500 rounded-full animate-spin" />
          <span>카카오 지도를 불러오는 중...</span>
        </div>
      </Card>
    );
  }

  if (loaderError) {
    return (
      <Card className="p-8">
        <div className="text-center text-red-500">
          <p className="font-medium">지도 로드 실패</p>
          <p className="text-sm mt-1">{String(loaderError)}</p>
          <p className="text-xs text-slate-500 mt-2">카카오 개발자 콘솔에서 현재 사이트 도메인이 웹 플랫폼에 등록되어 있는지 확인해주세요.</p>
        </div>
      </Card>
    );
  }

  const defaultCenter = campaignsWithCoords.length > 0
    ? { lat: campaignsWithCoords[0].latitude, lng: campaignsWithCoords[0].longitude }
    : { lat: 37.5665, lng: 126.9780 };

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    const items = Array.from(routeOrder);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    setRouteOrder(items);
    if (onRouteChange) {
      onRouteChange(items.map(id => campaignsWithCoords.find(c => c.id === id)));
    }
  };

  const routePositions = routeOrder
    .map(id => filteredCampaigns.find(c => c.id === id))
    .filter(Boolean)
    .map(c => ({ lat: c.latitude, lng: c.longitude }));

  const orderedCampaigns = routeOrder
    .map(id => campaignsWithCoords.find(c => c.id === id))
    .filter(Boolean);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* 지도 영역 */}
      <div className="lg:col-span-2 space-y-2">
        <Card className="overflow-hidden shadow-xs border-slate-200">
          <CardHeader className="bg-slate-50/70 p-3.5 border-b border-slate-200">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <div className="flex items-center gap-2">
                <CardTitle className="text-sm font-bold flex items-center gap-1.5 text-slate-800">
                  <MapPin className="w-4 h-4 text-orange-500" />
                  체험단 지도 ({filteredCampaigns.length})
                </CardTitle>

                {/* 필터 버튼 */}
                <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5 text-xs">
                  <button
                    onClick={() => setFilterMode('all')}
                    className={`px-2 py-0.5 rounded-md font-medium transition ${
                      filterMode === 'all' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    전체
                  </button>
                  <button
                    onClick={() => setFilterMode('unvisited')}
                    className={`px-2 py-0.5 rounded-md font-medium transition ${
                      filterMode === 'unvisited' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    체험 전
                  </button>
                  <button
                    onClick={() => setFilterMode('visited')}
                    className={`px-2 py-0.5 rounded-md font-medium transition ${
                      filterMode === 'visited' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    완료
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={fitBounds}
                  className="h-7 text-xs px-2 gap-1"
                  title="전체 마커 화면에 맞추기"
                >
                  <Focus className="w-3.5 h-3.5" />
                  화면 맞춤
                </Button>
                <Button
                  variant={showRoute ? "default" : "outline"}
                  size="sm"
                  onClick={() => setShowRoute(!showRoute)}
                  className={`h-7 text-xs px-2 gap-1 ${showRoute ? "bg-orange-500 hover:bg-orange-600 text-white" : ""}`}
                >
                  <Route className="w-3.5 h-3.5" />
                  동선 보기
                </Button>
              </div>
            </div>
          </CardHeader>

          <div className="relative" style={{ height: '520px', width: '100%' }}>
            <Map
              ref={mapRef}
              center={defaultCenter}
              level={5}
              style={{ width: '100%', height: '100%' }}
              draggable={true}
              zoomable={true}
            >
              {/* 커스텀 오버레이 마커 (체험단별 고유 색상 및 상태 반영) */}
              {filteredCampaigns.map((campaign, idx) => {
                const color = campaign.color || '#f97316';
                const isDone = !!campaign.visited;
                const isSelected = selectedCampaign?.id === campaign.id;

                return (
                  <CustomOverlayMap
                    key={campaign.id}
                    position={{ lat: campaign.latitude, lng: campaign.longitude }}
                    yAnchor={1.25}
                    zIndex={isSelected ? 10 : 1}
                  >
                    <div
                      onClick={() => setSelectedCampaign(campaign)}
                      className={`group flex flex-col items-center cursor-pointer transition-all select-none ${
                        isSelected ? 'scale-115' : 'hover:scale-105'
                      }`}
                    >
                      {/* 마커 뱃지 */}
                      <div
                        className={`px-2.5 py-1 rounded-full text-white text-xs font-bold shadow-md flex items-center gap-1.5 border-2 ${
                          isSelected ? 'ring-2 ring-slate-900 border-white' : 'border-white'
                        } ${isDone ? 'opacity-65' : ''}`}
                        style={{ backgroundColor: color }}
                      >
                        {isDone ? (
                          <span className="text-[11px] font-black">✓</span>
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
                        )}
                        <span className="max-w-[90px] truncate text-[11px] font-semibold">{campaign.name}</span>
                      </div>
                      {/* 꼬리표 */}
                      <div
                        className="w-0 h-0 border-x-4 border-x-transparent border-t-4"
                        style={{ borderTopColor: color }}
                      />
                    </div>
                  </CustomOverlayMap>
                );
              })}

              {/* 동선 경로 선 */}
              {showRoute && routePositions.length > 1 && (
                <Polyline
                  path={routePositions}
                  strokeWeight={4}
                  strokeColor="#f97316"
                  strokeOpacity={0.85}
                  strokeStyle="dash"
                />
              )}
            </Map>

            {/* 마커 클릭 시 나타나는 플로팅 정보 카드 */}
            {selectedCampaign && (
              <div className="absolute bottom-4 left-4 right-4 z-20 sm:left-auto sm:right-4 sm:w-80 bg-white/95 backdrop-blur-md rounded-xl p-3.5 shadow-lg border border-slate-200 transition-all">
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: selectedCampaign.color || '#f97316' }}
                    />
                    <h4 className="font-bold text-sm text-slate-900 truncate">{selectedCampaign.name}</h4>
                  </div>
                  <button
                    onClick={() => setSelectedCampaign(null)}
                    className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1 text-xs text-slate-600 mb-3">
                  {selectedCampaign.provided_service && (
                    <p className="truncate text-slate-700 font-medium">
                      🎁 {selectedCampaign.provided_service}
                    </p>
                  )}
                  {selectedCampaign.visit_address && (
                    <p className="truncate text-slate-500">
                      📍 {selectedCampaign.visit_address}
                    </p>
                  )}
                  <div className="flex items-center gap-2 pt-0.5">
                    {selectedCampaign.visited ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold text-[11px]">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 체험 완료
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-orange-600 font-semibold text-[11px]">
                        <Circle className="w-3.5 h-3.5" /> 체험 전
                      </span>
                    )}
                    {selectedCampaign.scheduled_date && (
                      <span className="text-slate-500 text-[11px]">
                        방문: {selectedCampaign.scheduled_date}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  {(selectedCampaign.naver_place_url || selectedCampaign.map_url) && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 h-7 text-xs gap-1"
                      onClick={() => window.open(selectedCampaign.naver_place_url || selectedCampaign.map_url, '_blank')}
                    >
                      <ExternalLink className="w-3 h-3" />
                      네이버 지도 길찾기
                    </Button>
                  )}
                  {onSelectCampaign && (
                    <Button
                      size="sm"
                      className="h-7 text-xs bg-slate-900 hover:bg-slate-800 text-white px-3"
                      onClick={() => onSelectCampaign(selectedCampaign)}
                    >
                      상세보기
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* 동선 계획 사이드바 */}
      <div className="lg:col-span-1">
        <Card className="shadow-xs border-slate-200">
          <CardHeader className="bg-slate-50/70 p-3.5 border-b border-slate-200">
            <div className="flex justify-between items-center">
              <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-800">
                <Route className="w-4 h-4 text-orange-500" />
                동선 계획 ({orderedCampaigns.length})
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRouteOrder(campaignsWithCoords.map(c => c.id))}
                className="h-7 w-7 p-0"
                title="동선 순서 초기화"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-3">
            {orderedCampaigns.length === 0 ? (
              <p className="text-center text-slate-500 py-12 text-sm">
                위치 정보가 있는 체험단이 없습니다
              </p>
            ) : (
              <DragDropContext onDragEnd={handleDragEnd}>
                <Droppable droppableId="route">
                  {(provided) => (
                    <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                      {orderedCampaigns.map((campaign, index) => {
                        const color = campaign.color || '#6b7280';
                        const isDone = !!campaign.visited;
                        return (
                          <Draggable key={campaign.id} draggableId={campaign.id} index={index}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                className={`flex items-center gap-2.5 p-2 rounded-lg border transition-all ${
                                  snapshot.isDragging
                                    ? 'bg-orange-50 border-orange-300 shadow-md'
                                    : 'bg-white border-slate-200/80 hover:border-slate-300'
                                } ${isDone ? 'opacity-55' : ''}`}
                              >
                                <div {...provided.dragHandleProps}>
                                  <GripVertical className="w-3.5 h-3.5 text-slate-400" />
                                </div>
                                <div
                                  className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                                  style={{ backgroundColor: color }}
                                >
                                  {index + 1}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className={`font-semibold text-xs truncate ${isDone ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                                    {campaign.name}
                                  </p>
                                  <p className="text-[11px] text-slate-500 truncate">{campaign.visit_address || '주소 없음'}</p>
                                </div>
                                <Badge className="text-[10px] shrink-0 font-normal py-0 px-1.5" variant="outline">
                                  {isDone ? '완료' : (campaign.category || '체험')}
                                </Badge>
                              </div>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </DragDropContext>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
