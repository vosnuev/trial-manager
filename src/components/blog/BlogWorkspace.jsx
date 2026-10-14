import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Upload, Trash2, Check, X, Sparkles, Send, Save, MapPin, ImagePlus } from 'lucide-react';
import { base44 } from '@/api/client';
import { localServer, fileUrl } from '@/api/localServer';
import BlogStatusBadge from './BlogStatusBadge';

const SECTIONS = [
  ['cover', '커버(대표)'], ['exterior', '외관'], ['interior', '내부'], ['detail', '메뉴·상담'],
  ['process', '체험 과정'], ['result', '결과'], ['etc', '기타'],
];
const BLOG_CATEGORIES = ['이모저모', '맛집', '카페', '뷰티인', '핫이슈', '생활/건강'];
const DEFAULT_CATEGORY = { 음식: '맛집', 카페: '카페', 뷰티: '뷰티인' };
const DEFAULT_DISCLOSURE = (platform) =>
  `${platform || '체험단'}을 통해 서비스를 무상으로 제공받아 작성한 솔직 후기입니다.`;

function Step({ n, title, done, children }) {
  return (
    <section className="border rounded-lg p-3 space-y-2">
      <h3 className="font-semibold text-sm flex items-center gap-2">
        <span className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center ${done ? 'bg-green-500 text-white' : 'bg-slate-200'}`}>
          {done ? <Check className="w-3 h-3" /> : n}
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

export default function BlogWorkspace({ campaign: initial, open, onOpenChange }) {
  const qc = useQueryClient();
  const [c, setC] = useState(initial);
  const [media, setMedia] = useState([]);
  const [busy, setBusy] = useState('');
  const [log, setLog] = useState([]);
  const [error, setError] = useState('');
  const [discRaw, setDiscRaw] = useState('');
  const fileInput = useRef(null);
  const bannerInput = useRef(null);

  useEffect(() => { setC(initial); }, [initial]);
  useEffect(() => {
    if (!open || !c?.id) return;
    localServer.listMedia(c.id).then((r) => setMedia(r.items)).catch((e) => setError(e.message));
  }, [open, c?.id]);

  const mission = useMemo(() => ({ ...(c?.mission || {}), keywords: c?.keywords || [] }), [c]);
  const sections = c?.media_sections || {};
  const disclosure = c?.disclosure || {};
  const draft = c?.draft;
  const validation = c?.validation;

  const save = async (patch) => {
    const next = { ...patch };
    if ((c.blog_status || '미작성') === '미작성' && !('blog_status' in patch)) next.blog_status = '작성중';
    const updated = await base44.entities.Campaign.update(c.id, next);
    setC(updated);
    qc.invalidateQueries({ queryKey: ['campaigns'] });
    return updated;
  };

  const guard = (label, fn) => async (...args) => {
    setBusy(label);
    setError('');
    setLog([]);
    try { await fn(...args); } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  // 1. 공정위
  const applyDisclosureRaw = guard('disclosure', async () => {
    const d = await localServer.setDisclosure(c.id, discRaw);
    await save({ disclosure: { ...disclosure, ...d, image: d.image || disclosure.image,
      text: d.text || disclosure.text || DEFAULT_DISCLOSURE(c.platform) } });
    setDiscRaw('');
  });
  const uploadBanner = guard('disclosure', async (file) => {
    const d = await localServer.uploadDisclosureImage(c.id, file);
    await save({ disclosure: { ...disclosure, image: d.image } });
  });

  // 2. 가게 정보
  const [placeUrl, setPlaceUrl] = useState(c?.naver_place_url || '');
  const fetchPlace = guard('place', async () => {
    const info = await localServer.placeInfo(placeUrl.trim(), setLog);
    await save({ naver_place_url: placeUrl.trim(), place_info: info });
  });

  // 3. 사진·영상
  const upload = guard('upload', async (files) => {
    const r = await localServer.uploadMedia(c.id, files);
    if (r.errors?.length) setError(r.errors.join('\n'));
    setMedia((m) => [...m, ...r.items]);
    if (c.blog_status === '미작성' || !c.blog_status) await save({});
  });
  const setSection = (name, sec) => save({ media_sections: { ...sections, [name]: sec } });
  const removeMedia = guard('upload', async (name) => {
    await localServer.deleteMedia(c.id, name);
    setMedia((m) => m.filter((x) => x.name !== name));
    const { [name]: _, ...rest } = sections;
    await save({ media_sections: rest });
  });

  // 4~6. 초안
  const [impressions, setImpressions] = useState(c?.impressions || '');
  const category = c?.blog_category || DEFAULT_CATEGORY[c?.category] || '이모저모';

  const makeDraft = guard('draft', async () => {
    await save({ impressions, blog_category: category });
    const place = c.place_info;
    const result = await localServer.makeDraft(c.id, {
      campaign: {
        name: c.name, platform: c.platform, provided_service: c.provided_service,
        visit_address: c.visit_address, keywords: c.keywords, category: c.category,
        place_query: place?.name || c.name, naver_place_url: c.naver_place_url, blog_category: category,
      },
      mission,
      place_info: place ? JSON.stringify(place) : '',
      impressions,
      media: media.map((m) => ({ name: m.name, section: sections[m.name] || 'etc' })),
      disclosure: { image: disclosure.image, text: disclosure.text || DEFAULT_DISCLOSURE(c.platform) },
    }, setLog);
    await save({ draft: result.draft, validation: result.validation, blog_status: '작성완료' });
  });

  const editDraft = async (patch) => {
    const nextDraft = { ...draft, ...patch };
    const v = await localServer.validate(nextDraft, mission);
    await save({ draft: nextDraft, validation: v });
  };
  const editBlockText = (i, text) => {
    const blocks = draft.blocks.map((b, j) => (j === i ? { ...b, text } : b));
    return editDraft({ blocks });
  };

  const publish = guard('publish', async (really) => {
    if (really && !window.confirm('네이버 블로그에 실제로 발행할까요?')) return;
    const r = await localServer.publish(c.id, draft, really, setLog);
    if (r.published) {
      await save({ blog_status: '발행완료', blog_url: r.url, published_at: new Date().toISOString() });
    } else {
      setLog((l) => [...l, '임시저장 완료 — 네이버 글쓰기의 "저장" 목록에서 확인하세요']);
    }
  });

  if (!c) return null;
  const photoCount = media.filter((m) => m.kind === 'image').length;
  const videoCount = media.length - photoCount;

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            블로그 작업 · {c.name} <BlogStatusBadge status={c.blog_status} />
          </DialogTitle>
        </DialogHeader>

        {c.review_deadline && (
          <p className="text-xs text-slate-500">리뷰 마감 {c.review_deadline} · 미션: 사진 {mission.min_photos ?? '-'}장 ·
            {' '}{mission.min_chars ?? '-'}자 · 키워드 {mission.keywords.join(', ') || '-'}</p>
        )}

        <div className="space-y-3">
          <Step n={1} title="공정위 표시 (글 맨 위)" done={!!(disclosure.image || disclosure.text)}>
            <div className="flex items-start gap-3">
              {disclosure.image ? (
                <img src={fileUrl(c.id, disclosure.image)} alt="공정위 배너" className="h-14 border rounded" />
              ) : <div className="h-14 w-24 border rounded text-[11px] text-slate-400 flex items-center justify-center">배너 없음</div>}
              <div className="flex-1 space-y-1">
                <Input value={disclosure.text ?? DEFAULT_DISCLOSURE(c.platform)}
                  onChange={(e) => setC({ ...c, disclosure: { ...disclosure, text: e.target.value } })}
                  onBlur={(e) => save({ disclosure: { ...disclosure, text: e.target.value } })} />
                <p className="text-[11px] text-slate-500">배너가 작아도 이 문구가 함께 들어가서 "눈에 띄게" 기준을 맞춰요.</p>
              </div>
            </div>
            <Textarea rows={2} placeholder="사이트가 준 HTML 코드 / 배너 이미지 주소 / 문구를 붙여넣기" value={discRaw}
              onChange={(e) => setDiscRaw(e.target.value)} />
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={!discRaw.trim() || !!busy} onClick={applyDisclosureRaw}>붙여넣은 내용 적용</Button>
              <Button size="sm" variant="outline" disabled={!!busy} onClick={() => bannerInput.current?.click()}>
                <ImagePlus className="w-3 h-3 mr-1" />배너 이미지 올리기
              </Button>
              <input ref={bannerInput} type="file" accept="image/*" hidden
                onChange={(e) => e.target.files[0] && uploadBanner(e.target.files[0])} />
            </div>
          </Step>

          <Step n={2} title="네이버 지도 가게 정보" done={!!c.place_info}>
            <div className="flex gap-2">
              <Input placeholder="네이버 지도 가게 링크 (naver.me/... 또는 map.naver.com/...)" value={placeUrl}
                onChange={(e) => setPlaceUrl(e.target.value)} />
              <Button size="sm" variant="outline" disabled={!placeUrl.trim() || !!busy} onClick={fetchPlace}>
                {busy === 'place' ? <Loader2 className="w-3 h-3 animate-spin" /> : <MapPin className="w-3 h-3" />}<span className="ml-1">가져오기</span>
              </Button>
            </div>
            {c.place_info && (
              <p className="text-xs text-slate-600 whitespace-pre-line bg-slate-50 rounded p-2">{c.place_info.summary}</p>
            )}
          </Step>

          <Step n={3} title={`사진·영상 (사진 ${photoCount}장 / 영상 ${videoCount}개)`}
            done={photoCount >= (mission.min_photos || 1)}>
            <Button size="sm" variant="outline" disabled={!!busy} onClick={() => fileInput.current?.click()}>
              {busy === 'upload' ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Upload className="w-3 h-3 mr-1" />}
              사진앱에서 고르기
            </Button>
            <input ref={fileInput} type="file" accept="image/*,video/*" multiple hidden
              onChange={(e) => { if (e.target.files.length) upload(e.target.files); e.target.value = ''; }} />
            <p className="text-[11px] text-slate-500">위치정보(GPS)는 자동으로 지워져요. 사진마다 들어갈 위치(섹션)를 골라 주세요.</p>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {media.map((m) => (
                <div key={m.name} className="relative group">
                  {m.kind === 'video'
                    ? <video src={fileUrl(c.id, m.name)} className="w-full aspect-square object-cover rounded" muted />
                    : <img src={fileUrl(c.id, m.name)} alt="" className="w-full aspect-square object-cover rounded" loading="lazy" />}
                  <button className="absolute top-1 right-1 bg-black/60 rounded p-0.5 opacity-0 group-hover:opacity-100"
                    onClick={() => removeMedia(m.name)} title="삭제"><Trash2 className="w-3 h-3 text-white" /></button>
                  <select className="w-full text-[11px] border rounded mt-1" value={sections[m.name] || 'etc'}
                    onChange={(e) => setSection(m.name, e.target.value)}>
                    {SECTIONS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </Step>

          <Step n={4} title="느낀 점 (자세할수록 좋아요)" done={impressions.trim().length > 50}>
            <Textarea rows={6} value={impressions} onChange={(e) => setImpressions(e.target.value)}
              onBlur={() => save({ impressions })}
              placeholder="예) 방문 이유, 상담 과정, 시술/메뉴, 결과, 분위기, 아쉬운 점…" />
          </Step>

          <Step n={5} title="초안 만들기" done={!!draft}>
            <div className="flex flex-wrap items-center gap-2">
              <select className="text-sm border rounded px-2 py-1" value={category}
                onChange={(e) => save({ blog_category: e.target.value })}>
                {BLOG_CATEGORIES.map((x) => <option key={x}>{x}</option>)}
              </select>
              <Button size="sm" className="bg-orange-500 hover:bg-orange-600" disabled={!!busy || !media.length} onClick={makeDraft}>
                {busy === 'draft' ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Sparkles className="w-3 h-3 mr-1" />}
                {draft ? '다시 만들기' : '초안 만들기'} (1~2분)
              </Button>
            </div>

            {draft && (
              <div className="space-y-2">
                <div className="space-y-1">
                  <label className="text-xs text-slate-500">제목</label>
                  <Input value={draft.title} onChange={(e) => setC({ ...c, draft: { ...draft, title: e.target.value } })}
                    onBlur={(e) => editDraft({ title: e.target.value })} />
                  {draft.title_alt && (
                    <button className="text-xs text-blue-600 underline" onClick={() => editDraft({ title: draft.title_alt, title_alt: draft.title })}>
                      홈판형 제목으로 바꾸기: {draft.title_alt}
                    </button>
                  )}
                </div>

                {validation && (
                  <ul className="grid grid-cols-2 gap-1 text-xs">
                    {validation.checks.map((ck) => (
                      <li key={ck.key} className={`flex items-center gap-1 ${ck.ok ? 'text-green-700' : 'text-red-600'}`}>
                        {ck.ok ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}{ck.label}: {ck.detail}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="border rounded p-2 space-y-2 max-h-[45vh] overflow-y-auto bg-slate-50">
                  {draft.cover_image && <img src={fileUrl(c.id, draft.cover_image)} alt="커버" className="h-24 rounded" />}
                  <p className="text-xs text-slate-500">[지도] {draft.place_query} · [정보] {draft.info_line}</p>
                  {draft.blocks.map((b, i) => (
                    <div key={i}>
                      {b.type === 'text' && (
                        <Textarea rows={Math.min(8, b.text.split('\n').length + 1)} defaultValue={b.text}
                          onBlur={(e) => e.target.value !== b.text && editBlockText(i, e.target.value)} className="text-sm bg-white" />
                      )}
                      {b.type === 'image' && (
                        <div className="flex gap-1 flex-wrap">
                          {b.files.map((f) => <img key={f} src={fileUrl(c.id, f)} alt="" className="h-16 rounded" />)}
                          <span className="text-[11px] text-slate-400 self-end">{b.layout === 'collage' ? '콜라주' : ''}</span>
                        </div>
                      )}
                      {b.type === 'video' && <p className="text-xs text-slate-500">[동영상] {b.file}</p>}
                      {b.type === 'oglink' && <p className="text-xs text-slate-500">[링크 카드] {b.url}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Step>

          <Step n={6} title="네이버에 올리기" done={c.blog_status === '발행완료'}>
            {c.blog_url && <a href={c.blog_url} target="_blank" rel="noreferrer" className="text-sm text-blue-600 underline">{c.blog_url}</a>}
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={!draft || !!busy} onClick={() => publish(false)}>
                <Save className="w-3 h-3 mr-1" />임시저장으로 넣어보기
              </Button>
              <Button size="sm" className="bg-green-600 hover:bg-green-700" disabled={!draft || !!busy} onClick={() => publish(true)}>
                {busy === 'publish' ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Send className="w-3 h-3 mr-1" />}발행하기
              </Button>
            </div>
            {validation && !validation.passed && <p className="text-xs text-red-600">미션 검사에 빠진 항목이 있어요. 그래도 발행할 수는 있어요.</p>}
          </Step>

          {log.length > 0 && <ul className="text-xs text-slate-500">{log.map((l, i) => <li key={i}>· {l}</li>)}</ul>}
          {error && <p className="text-sm text-red-600 whitespace-pre-line">{error}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
