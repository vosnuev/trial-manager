-- =====================================================
-- 체험단 매니저 — Supabase 초기 스키마
-- =====================================================
-- Supabase 대시보드 → SQL Editor → New Query → 아래 붙여넣기 → Run
-- 또는 supabase CLI: `supabase db push`
-- =====================================================

-- =====================================================
-- 1) campaigns 테이블
-- =====================================================
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),

  -- 기본
  name text not null,
  platform text,
  category text,

  -- 일정/장소
  review_deadline date,
  provided_service text,
  visit_address text,
  map_url text,
  latitude double precision,
  longitude double precision,

  -- 근처 역 (array of {text, color})
  nearby_stations jsonb default '[]'::jsonb,

  -- 가능 요일/시간
  available_days text[] default '{}',
  available_time_start text,
  available_time_end text,
  same_day_reservation boolean default false,

  -- 확정 일정
  scheduled_date date,
  scheduled_time text,
  visited boolean default false,

  -- 기타
  notes text,
  additional_notes text,
  campaign_link text,
  keywords text[] default '{}',
  images text[] default '{}',
  review_completed boolean default false,
  contact text,

  -- 진행 상태
  status text default '대기중' check (status in ('대기중', '예약완료', '체험완료', '리뷰완료')),

  -- 메타
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_campaigns_user_id on public.campaigns(user_id);
create index if not exists idx_campaigns_review_deadline on public.campaigns(review_deadline);
create index if not exists idx_campaigns_scheduled_date on public.campaigns(scheduled_date);
create index if not exists idx_campaigns_status on public.campaigns(status);

-- updated_at 자동 갱신 트리거
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- 트리거가 이미 있으면 삭제 후 재생성 (멱등)
drop trigger if exists trg_campaigns_updated_at on public.campaigns;
create trigger trg_campaigns_updated_at
  before update on public.campaigns
  for each row execute function public.set_updated_at();

-- =====================================================
-- 2) blocked_times 테이블 (차단 시간)
-- =====================================================
create table if not exists public.blocked_times (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day_of_week text not null check (day_of_week in ('일','월','화','수','목','금','토')),
  start_time text not null,
  end_time text not null,
  title text,
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_blocked_times_user_id on public.blocked_times(user_id);
create index if not exists idx_blocked_times_day on public.blocked_times(user_id, day_of_week);

drop trigger if exists trg_blocked_times_updated_at on public.blocked_times;
create trigger trg_blocked_times_updated_at
  before update on public.blocked_times
  for each row execute function public.set_updated_at();

-- =====================================================
-- 3) RLS (Row Level Security) — 사용자별 격리
-- =====================================================
alter table public.campaigns enable row level security;
alter table public.blocked_times enable row level security;

-- campaigns: 본인 데이터만 읽기/쓰기
create policy "Users can manage own campaigns"
  on public.campaigns
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- blocked_times: 본인 데이터만
create policy "Users can manage own blocked_times"
  on public.blocked_times
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- =====================================================
-- 4) Realtime 활성화 (실시간 구독) — 멱등
-- =====================================================
do $$
 begin
   alter publication supabase_realtime add table public.campaigns;
 exception when duplicate_object then null;
 end $$;

do $$
 begin
   alter publication supabase_realtime add table public.blocked_times;
 exception when duplicate_object then null;
 end $$;

-- =====================================================
-- 5) Storage 버킷 — 이미지 업로드용
-- =====================================================
-- Supabase 대시보드 → Storage → New bucket → 이름: public-files, Public: ON
-- 또는 SQL로:
-- insert into storage.buckets (id, name, public)
-- values ('public-files', 'public-files', true)
-- on conflict (id) do nothing;
--
-- Storage 정책 (버킷 생성 후):
-- create policy "Users can upload to public-files"
--   on storage.objects for insert
--   with check ( bucket_id = 'public-files' and auth.role() = 'authenticated' );
--
-- create policy "Public read access for public-files"
--   on storage.objects for select
--   using ( bucket_id = 'public-files' );

-- =====================================================
-- 완료 메시지
-- =====================================================
do $$
begin
  raise notice '체험단 매니저 스키마 적용 완료.';
  raise notice '다음 단계: Storage에서 public-files 버킷을 생성하세요.';
end $$;