import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, Link as LinkIcon } from 'lucide-react';
import { localServer } from '@/api/localServer';
import { base44 } from '@/api/client';

const DAY_ORDER = ['일', '월', '화', '수', '목', '금', '토'];

/** 체험단 링크 → 로컬 서버가 페이지를 읽고 정리 → 체험단 생성 (+공정위 배너 저장) */
export default function ImportByLink({ open, onOpenChange, onCreated }) {
  const [url, setUrl] = useState('');
  const [mapUrl, setMapUrl] = useState('');
  const [log, setLog] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    setBusy(true);
    setError('');
    setLog([]);
    try {
      const d = await localServer.importCampaign(url.trim(), setLog);
      if (!d.name) throw new Error('체험단 이름을 찾지 못했어요. 다시 시도해 주세요.');
      const created = await base44.entities.Campaign.create({
        name: d.name,
        platform: d.platform,
        channel: d.channel || 'blog',
        category: d.category,
        provided_service: d.provided_service,
        visit_address: d.visit_address,
        contact: d.contact,
        available_days: (d.available_days || []).filter((x) => DAY_ORDER.includes(x)),
        available_time_start: d.available_time_start,
        available_time_end: d.available_time_end,
        same_day_reservation: !!d.same_day_reservation,
        visit_deadline: d.visit_deadline,
        review_deadline: d.review_deadline,
        keywords: (d.keywords || []).map((k) => k.replace(/^#/, '').trim()).filter(Boolean),
        mission: d.mission || {},
        campaign_link: d.campaign_link,
        guide_raw: d.guide_raw,
        naver_place_url: mapUrl.trim() || undefined,
        blog_status: '미작성',
      });
      // 공정위: 사이트가 준 배너 이미지 / 문구를 바로 저장
      const raw = d.disclosure_image_url || d.disclosure_text;
      if (raw) {
        try {
          const disc = await localServer.setDisclosure(created.id, raw);
          await base44.entities.Campaign.update(created.id, { disclosure: disc });
        } catch (e) {
          setLog((l) => [...l, `공정위 배너 저장 실패: ${e.message}`]);
        }
      }
      onCreated?.(created);
      setUrl('');
      setMapUrl('');
      onOpenChange(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>링크로 체험단 추가</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-slate-500">리뷰노트·디너의여왕·포포몬·레뷰·강남맛집 등 당첨된 체험단 링크를 붙여넣으세요. 로그인이 필요하다고 나오면 상단의 "사이트 로그인"을 먼저 해 주세요.</p>
          <Input placeholder="https://www.reviewnote.co.kr/campaigns/..." value={url}
            onChange={(e) => setUrl(e.target.value)} disabled={busy} />
          <Input placeholder="네이버 지도 URL (선택 — 있으면 넣어주세요, 나중에 블로그 작업에서 바꿀 수 있어요)"
            value={mapUrl} onChange={(e) => setMapUrl(e.target.value)} disabled={busy} />
          <Button onClick={run} disabled={busy || !url.trim()} className="w-full bg-orange-500 hover:bg-orange-600">
            {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <LinkIcon className="w-4 h-4 mr-2" />}
            {busy ? '읽는 중… (30초~1분)' : '읽어서 추가하기'}
          </Button>
          {log.length > 0 && (
            <ul className="text-xs text-slate-500 space-y-0.5">{log.map((l, i) => <li key={i}>· {l}</li>)}</ul>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
