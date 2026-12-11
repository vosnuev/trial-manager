import React, { useState } from 'react';
import { base44 } from '@/api/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Calendar, Map, ListTodo, Search, Link as LinkIcon, LayoutGrid } from 'lucide-react';
import { format, parseISO, isSameDay } from 'date-fns';
import { ko } from 'date-fns/locale';


import CampaignForm from '@/components/campaign/CampaignForm';
import CampaignCard from '@/components/campaign/CampaignCard';
import CampaignDetail from '@/components/campaign/CampaignDetail';
import MonthlyCalendar from '@/components/schedule/MonthlyCalendar';
import CampaignMap from '@/components/map/CampaignMap';
import ImportByLink from '@/components/campaign/ImportByLink';
import SiteLogin from '@/components/campaign/SiteLogin';
import { CHANNELS, channelOf } from '@/components/campaign/ChannelBadge';
import BlogWorkspace from '@/components/blog/BlogWorkspace';
import CampaignDashboard from '@/components/campaign/CampaignDashboard';


const STATIONS = [
  '전체', '강남', '역삼', '선릉', '신논현', '논현', '압구정', '청담',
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

const BOARD_COLUMNS = [
  { id: 'before_visit', title: '체험 전', color: 'bg-slate-400' },
  { id: 'unwritten', title: '체험 완료 · 글 미작성', color: 'bg-violet-400' },
  { id: 'writing', title: '글 작성중', color: 'bg-amber-400' },
  { id: 'done', title: '완료', color: 'bg-emerald-400' },
];

const boardColumnOf = (campaign) => {
  if (!campaign.visited) return 'before_visit';
  if (campaign.blog_status === '작성중') return 'writing';
  if (['작성완료', '발행완료'].includes(campaign.blog_status)) return 'done';
  return 'unwritten';
};


export default function Home() {
  const [activeTab, setActiveTab] = useState('campaigns');
  const [showCampaignForm, setShowCampaignForm] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState(null);
  const [sortBy, setSortBy] = useState('review_deadline');
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [showImport, setShowImport] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [channelFilter, setChannelFilter] = useState('all');
  const [blogCampaign, setBlogCampaign] = useState(null);
  const [campaignView, setCampaignView] = useState('list');


  const queryClient = useQueryClient();


  // 캠페인 목록 조회
  const { data: campaigns = [] } = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => base44.entities.Campaign.list(),
  });


  // 정렬 및 필터링된 캠페인
  const filteredCampaigns = campaigns
    .filter(campaign => {
      // 채널(블로그/릴스/클립) 필터
      if (channelFilter !== 'all' && channelOf(campaign) !== channelFilter) return false;
      // 검색어 필터
      if (!searchQuery) return true;
      return campaign.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        campaign.visit_address?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        campaign.provided_service?.toLowerCase().includes(searchQuery.toLowerCase());
    })
    .sort((a, b) => {
      if (sortBy === 'review_deadline') {
        const dateA = a.review_deadline || '';
        const dateB = b.review_deadline || '';
        return dateA.localeCompare(dateB);
      } else if (sortBy === 'platform') {
        const platformA = a.platform || '';
        const platformB = b.platform || '';
        return platformA.localeCompare(platformB, 'ko');
      } else if (sortBy === 'station') {
        // nearby_stations 원소는 {text, color} 객체
        const stationA = a.nearby_stations?.[0]?.text || '';
        const stationB = b.nearby_stations?.[0]?.text || '';
        return stationA.localeCompare(stationB, 'ko');
      }
      return 0;
    });


  // 선택된 날짜의 캠페인
  const campaignsForSelectedDate = selectedDate
    ? campaigns.filter(campaign => {
      // 체험확정날짜가 있으면 그날짜만 표시
      if (campaign.scheduled_date) {
        try {
          const scheduledDate = parseISO(campaign.scheduled_date);
          return isSameDay(selectedDate, scheduledDate);
        } catch {
          return false;
        }
      }

      // 체험확정날짜가 없으면 체험가능요일에 따라 리뷰마감일까지 표시
      if (!campaign.available_days || campaign.available_days.length === 0) {
        return false;
      }

      const dayOfWeek = format(selectedDate, 'EEE', { locale: ko });
      const isAvailableDay = campaign.available_days.includes(dayOfWeek);

      if (!isAvailableDay) return false;

      // 리뷰마감일 체크
      if (campaign.review_deadline) {
        try {
          const deadline = parseISO(campaign.review_deadline);
          return selectedDate <= deadline && selectedDate >= new Date();
        } catch {
          return false;
        }
      }

      return true;
    })
    : [];


  // 캠페인 생성/수정
  const campaignMutation = useMutation({
    mutationFn: async (data) => {
      // 주소로 좌표 가져오기
      let latitude = data.latitude;
      let longitude = data.longitude;
      if (!latitude && (data.visit_address || data.name)) {
        try {
          const query = data.visit_address || data.name;
          const geoResult = await base44.integrations.Core.InvokeLLM({
            prompt: `다음 한국 주소의 정확한 위도와 경도를 알려줘: "${query}"`,
            add_context_from_internet: true,
            response_json_schema: {
              type: 'object',
              properties: {
                latitude: { type: 'number' },
                longitude: { type: 'number' }
              }
            }
          });
          latitude = geoResult.latitude;
          longitude = geoResult.longitude;
        } catch (error) {
          console.error('좌표 추출 실패:', error);
        }
      }

      const campaignData = { ...data, latitude, longitude };
      if (editingCampaign) {
        return base44.entities.Campaign.update(editingCampaign.id, campaignData);
      }
      return base44.entities.Campaign.create(campaignData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      setShowCampaignForm(false);
      setEditingCampaign(null);
    },
  });


  // 캠페인 삭제
  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Campaign.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaigns'] }),
  });


  const handleEdit = (campaign) => {
    setEditingCampaign(campaign);
    setShowCampaignForm(true);
  };


  return (
    <>
      <CampaignDashboard
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        campaigns={campaigns}
        filteredCampaigns={filteredCampaigns}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        campaignsForSelectedDate={campaignsForSelectedDate}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onImport={() => setShowImport(true)}
        onLogin={() => setShowLogin(true)}
        onCreate={() => setShowCampaignForm(true)}
        onEdit={handleEdit}
        onDelete={(id) => deleteMutation.mutate(id)}
        onBulkVisited={async (ids) => {
          await Promise.all(ids.map((id) => base44.entities.Campaign.update(id, { visited: true })));
            queryClient.invalidateQueries({ queryKey: ['campaigns'] });
        }}
        onSelect={setSelectedCampaign}
        onOpenBlog={() => setBlogCampaign(campaigns.find(campaign => campaign.blog_status === '작성중') || campaigns[0])}
      />
      <div className="hidden">
        {/* 헤더 */}
        <div className="mb-4 md:mb-6 text-center">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-800">
            체험단 매니저
          </h1>
        </div>


        {/* 탭 네비게이션 */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
            <TabsList className="bg-white shadow-sm border w-full sm:w-auto">
              <TabsTrigger value="campaigns" className="flex-1 sm:flex-none text-xs sm:text-sm">
                <ListTodo className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                체험단
              </TabsTrigger>
              <TabsTrigger value="schedule" className="flex-1 sm:flex-none text-xs sm:text-sm">
                <Calendar className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                스케줄
              </TabsTrigger>
              <TabsTrigger value="map" className="flex-1 sm:flex-none text-xs sm:text-sm">
                <Map className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                지도
              </TabsTrigger>
            </TabsList>


            {activeTab === 'campaigns' && (
              <div className="flex gap-2 w-full sm:w-auto">
                <Button
                  onClick={() => setShowImport(true)}
                  className="bg-orange-500 hover:bg-orange-600 flex-1 sm:flex-none text-sm"
                  size="sm"
                >
                  <LinkIcon className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                  링크로 추가
                </Button>
                <Button
                  onClick={() => setShowCampaignForm(true)}
                  variant="outline"
                  className="flex-1 sm:flex-none text-sm"
                  size="sm"
                >
                  <Plus className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                  직접 입력
                </Button>
                <Button onClick={() => setShowLogin(true)} variant="ghost" size="sm" className="text-sm">
                  사이트 로그인
                </Button>
              </div>
            )}
          </div>


          {/* 체험단 목록 */}
          <TabsContent value="campaigns" className="space-y-4">
            {/* 필터 */}
            <div className="bg-white p-3 rounded-lg shadow-sm">
              <div className="flex flex-wrap gap-2">
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-full sm:w-48 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="review_deadline">리뷰마감일순</SelectItem>
                    <SelectItem value="platform">체험단목록순</SelectItem>
                    <SelectItem value="station">지역별순</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={channelFilter} onValueChange={setChannelFilter}>
                  <SelectTrigger className="w-28 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체 채널</SelectItem>
                    {CHANNELS.map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}
                  </SelectContent>
                </Select>


                {showSearch ? (
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="검색..."
                      className="pl-9 text-sm"
                      autoFocus
                    />
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setShowSearch(true)}
                    className="shrink-0"
                  >
                    <Search className="w-4 h-4" />
                  </Button>
                )}
                <div className="flex rounded-md border bg-slate-50 p-0.5" aria-label="체험단 보기 방식">
                  <Button
                    type="button"
                    variant={campaignView === 'list' ? 'secondary' : 'ghost'}
                    size="sm"
                    className="h-8 px-2"
                    onClick={() => setCampaignView('list')}
                    aria-pressed={campaignView === 'list'}
                  >
                    <ListTodo className="mr-1 h-4 w-4" /> 목록
                  </Button>
                  <Button
                    type="button"
                    variant={campaignView === 'board' ? 'secondary' : 'ghost'}
                    size="sm"
                    className="h-8 px-2"
                    onClick={() => setCampaignView('board')}
                    aria-pressed={campaignView === 'board'}
                  >
                    <LayoutGrid className="mr-1 h-4 w-4" /> 보드
                  </Button>
                </div>
              </div>
            </div>


            {filteredCampaigns.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-lg">
                <h3 className="text-lg font-semibold text-slate-700 mb-2">
                  체험단이 없어요
                </h3>
                <p className="text-sm text-slate-500 mb-4">
                  새로운 체험단을 추가해보세요!
                </p>
                <Button
                  onClick={() => setShowCampaignForm(true)}
                  className="bg-orange-500 hover:bg-orange-600"
                  size="sm"
                >
                  <Plus className="w-3 h-3 mr-2" />
                  체험단 추가
                </Button>
              </div>
            ) : campaignView === 'list' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredCampaigns.map(campaign => (
                  <CampaignCard
                    key={campaign.id}
                    campaign={campaign}
                    onEdit={handleEdit}
                    onDelete={(id) => deleteMutation.mutate(id)}
                    onClick={() => setSelectedCampaign(campaign)}
                  />
                ))}
              </div>
            ) : (
              <div className="grid gap-3 lg:grid-cols-4">
                {BOARD_COLUMNS.map(column => {
                  const columnCampaigns = filteredCampaigns.filter(
                    campaign => boardColumnOf(campaign) === column.id
                  );

                  return (
                    <section key={column.id} className="min-w-0 rounded-xl bg-slate-100/80 p-3">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${column.color}`} />
                          <h2 className="truncate text-sm font-semibold text-slate-700">{column.title}</h2>
                        </div>
                        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500">
                          {columnCampaigns.length}
                        </span>
                      </div>
                      <div className="space-y-3">
                        {columnCampaigns.length === 0 ? (
                          <p className="rounded-lg border border-dashed border-slate-300 px-3 py-8 text-center text-xs text-slate-400">
                            해당 체험단이 없어요
                          </p>
                        ) : columnCampaigns.map(campaign => (
                          <CampaignCard
                            key={campaign.id}
                            campaign={campaign}
                            onEdit={handleEdit}
                            onDelete={(id) => deleteMutation.mutate(id)}
                            onClick={() => setSelectedCampaign(campaign)}
                          />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </TabsContent>


          {/* 스케줄 */}
          <TabsContent value="schedule" className="space-y-4">
            <MonthlyCalendar
              campaigns={campaigns}
              onDateClick={setSelectedDate}
              selectedDate={selectedDate}
            />


            {selectedDate && (
              <div className="bg-white p-4 rounded-lg shadow-sm">
                <h3 className="font-semibold mb-3">
                  {format(selectedDate, 'yyyy년 M월 d일 (EEE)', { locale: ko })}
                </h3>
                {campaignsForSelectedDate.length === 0 ? (
                  <p className="text-sm text-slate-500">이 날짜에 예정된 체험단이 없습니다.</p>
                ) : (
                  <div className="space-y-2">
                    {campaignsForSelectedDate.map(campaign => (
                      <div
                        key={campaign.id}
                        className="p-3 bg-slate-50 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors"
                        onClick={() => setSelectedCampaign(campaign)}
                      >
                        <div className="font-medium text-sm">{campaign.name}</div>
                        {campaign.scheduled_time && (
                          <div className="text-xs text-slate-500 mt-1">
                            {campaign.scheduled_time}
                          </div>
                        )}
                        {campaign.available_time_start && !campaign.scheduled_time && (
                          <div className="text-xs text-slate-500 mt-1">
                            {campaign.available_time_start} - {campaign.available_time_end}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </TabsContent>


          {/* 지도 */}
          <TabsContent value="map">
            <CampaignMap campaigns={campaigns.filter(c => c.latitude && c.longitude)} />
          </TabsContent>
        </Tabs>
      </div>


        {/* 캠페인 폼 다이얼로그 */}
        <Dialog open={showCampaignForm} onOpenChange={setShowCampaignForm}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-lg">
                {editingCampaign ? '체험단 수정' : '새 체험단 추가'}
              </DialogTitle>
            </DialogHeader>
            <CampaignForm
              initialData={editingCampaign}
              onSubmit={(data) => campaignMutation.mutate(data)}
              onCancel={() => {
                setShowCampaignForm(false);
                setEditingCampaign(null);
              }}
            />
          </DialogContent>
        </Dialog>


        {/* 캠페인 상세 */}
        {selectedCampaign && (
          <CampaignDetail
            campaign={selectedCampaign}
            onClose={() => setSelectedCampaign(null)}
            onOpenBlog={() => { setBlogCampaign(selectedCampaign); setSelectedCampaign(null); }}
            onChangeChannel={async (channel) => {
              const updated = await base44.entities.Campaign.update(selectedCampaign.id, { channel });
              setSelectedCampaign(updated);
              queryClient.invalidateQueries({ queryKey: ['campaigns'] });
            }}
            onUpdate={async (patch) => {
              const updated = await base44.entities.Campaign.update(selectedCampaign.id, patch);
              setSelectedCampaign(updated);
              queryClient.invalidateQueries({ queryKey: ['campaigns'] });
            }}
          />
        )}

        <SiteLogin open={showLogin} onOpenChange={setShowLogin} />

        <ImportByLink
          open={showImport}
          onOpenChange={setShowImport}
          onCreated={() => queryClient.invalidateQueries({ queryKey: ['campaigns'] })}
        />

        {blogCampaign && (
          <BlogWorkspace
            campaign={blogCampaign}
            open={!!blogCampaign}
            onOpenChange={(v) => !v && setBlogCampaign(null)}
          />
        )}
    </>
  );
}
