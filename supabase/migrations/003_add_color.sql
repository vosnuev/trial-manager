-- =====================================================
-- 003. 체험단별 색깔 컬럼 추가
-- =====================================================
-- Supabase 대시보드 → SQL Editor → New Query → Run
-- =====================================================

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS color text DEFAULT '#6b7280';
