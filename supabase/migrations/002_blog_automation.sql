-- =====================================================
-- 002: 블로그 자동화용 칸 추가 (기존 데이터 영향 없음, 칸 추가만)
-- =====================================================

-- 새 행의 user_id를 로그인 사용자로 자동 채움 (RLS insert 통과용)
alter table public.campaigns alter column user_id set default auth.uid();

alter table public.campaigns
  add column if not exists channel text default 'blog',            -- blog / reels / instagram ...
  add column if not exists visit_deadline date,                     -- 체험 기간 끝
  add column if not exists guide_raw text,                          -- 체험단 페이지 원문
  add column if not exists mission jsonb default '{}'::jsonb,       -- {min_photos, min_chars, map_required, video_required, disclosure_required, guide_notes}
  add column if not exists disclosure jsonb default '{}'::jsonb,    -- {image, text, link}
  add column if not exists naver_place_url text,
  add column if not exists place_info jsonb,                        -- 네이버 지도에서 읽은 가게 정보
  add column if not exists impressions text,                        -- 사용자가 쓴 느낀 점
  add column if not exists media_sections jsonb default '{}'::jsonb,-- {파일이름: 섹션}
  add column if not exists draft jsonb,                             -- 최신 초안
  add column if not exists validation jsonb,                        -- 미션 검사 결과
  add column if not exists blog_category text,                      -- 네이버 블로그 카테고리
  add column if not exists blog_status text default '미작성',
  add column if not exists blog_url text,
  add column if not exists published_at timestamptz,
  add column if not exists stats jsonb default '{}'::jsonb;         -- 조회수 등 성과 기록

do $$ begin
  alter table public.campaigns add constraint campaigns_blog_status_check
    check (blog_status in ('미작성', '작성중', '작성완료', '발행완료'));
exception when duplicate_object then null;
end $$;

create index if not exists idx_campaigns_blog_status on public.campaigns(blog_status);
