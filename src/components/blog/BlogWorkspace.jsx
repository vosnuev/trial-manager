import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Trash2, Check, X, Sparkles, Send, Save, MapPin, ImagePlus } from 'lucide-react';
import { base44 } from '@/api/client';
import { localServer, fileUrl } from '@/api/localServer';
import BlogStatusBadge from './BlogStatusBadge';
import DropZone from './DropZone';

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
  const bannerInput = useRef(null);

  useEffect(() => { setLocal(initial); }, [initial]);
  useEffect(() => {
    if (!open || !c?.id) return;
    localServer.listMedia(c.id).then((r) => setMedia(r.items)).catch((e) => setError(e.message));
  }, [open, c?.id]);

  const mission = useMemo(() => ({ ...(c?.mission || {}), keywords: c?.keywords || [] }), [c]);
  const storeLinks = c?.place_info?.links || [];
  const excludedLinks = c?.place_info?.excluded_links || [];
  const sections = c?.media_sections || {};
  const disclosure = c?.disclosure || {};
  const draft = c?.draft;
  const validation = c?.validation;

  // 저장은 한 줄로 세워서 순서대로 처리한다. 앞 저장이 끝나기 전에 다음 변경이 와도
  // 항상 '최신 상태(cRef)' 위에 덮어써서 수정 내용이 사라지지 않게 한다.
  const cRef = useRef(initial);
  const queue = useRef(Promise.resolve());
  const setLocal = (updater) => {
    setC((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      cRef.current = next;
      return next;
    });
  };
  const save = (patchOrFn, opts = {}) => {
    const run = async () => {
      const cur = cRef.current;
      // async 함수를 넘겨도 값이 제대로 풀리도록 await 한다(예전엔 Promise를 그대로 펼쳐 저장이 비었다)
      const patch = typeof patchOrFn === 'function' ? await patchOrFn(cur) : patchOrFn;
      const next = { ...patch };
      // 상태를 '작성중'으로 올리는 건 실제로 작업을 했을 때만 한다.
      // 예전에는 저장할 때마다 올려서, 창을 열었다 닫기만 해도(공정위 문구 칸 blur) 상태가 바뀌었다.
      if (opts.markWriting && (cur.blog_status || '미작성') === '미작성' && !('blog_status' in patch)) {
        next.blog_status = '작성중';
      }
      const updated = await base44.entities.Campaign.update(cur.id, next);
      setLocal((prev) => ({ ...prev, ...updated }));
      qc.invalidateQueries({ queryKey: ['campaigns'] });
      return updated;
    };
    const p = queue.current.then(run, run);
    queue.current = p.catch((e) => setError(`저장 실패: ${e.message}`));
    return p;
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
    await save((cur) => {
      const prev = cur.disclosure || {};
      return { disclosure: { ...prev, ...d, image: d.image || prev.image,
        text: d.text || prev.text || DEFAULT_DISCLOSURE(cur.platform) } };
    });
    setDiscRaw('');
  });
  const uploadBanner = guard('disclosure', async (file) => {
    const d = await localServer.uploadDisclosureImage(c.id, file);
    await save((cur) => ({ disclosure: { ...(cur.disclosure || {}), image: d.image } }));
  });

  // 2. 가게 정보
  // 기본값은 가게 이름 → 이름으로 네이버 지도에서 자동으로 찾는다
  const [placeUrl, setPlaceUrl] = useState(c?.naver_place_url || c?.name || '');
  const fetchPlace = guard('place', async () => {
    const info = await localServer.placeInfo(placeUrl, setLog);
    await save({ naver_place_url: info.naver_place_url, place_info: info });
    setPlaceUrl(info.naver_place_url || placeUrl);
  });

  // 3. 사진·영상
  const [mosaicPhotos, setMosaicPhotos] = useState(false);
  const [mosaicVideos, setMosaicVideos] = useState(false);
  const uploadWith = (label, mosaicOn) => guard(label, async (files) => {
    const r = await localServer.uploadMedia(c.id, files, mosaicOn);
    if (r.errors?.length) setError(r.errors.join('\n'));
    setMedia((m) => [...m, ...r.items]);
    if ((cRef.current.blog_status || '미작성') === '미작성') await save({}, { markWriting: true });
  });
  const uploadPhotos = uploadWith('upload-photo', mosaicPhotos);
  const uploadVideos = uploadWith('upload-video', mosaicVideos);
  const toggleMosaic = guard('mosaic', async (name, on) => {
    const item = await localServer.setMosaic(c.id, name, on);
    setMedia((list) => list.map((m) => (m.name === name ? item : m)));
  });

  const setSection = (name, sec) => {
    setLocal((prev) => ({ ...prev, media_sections: { ...(prev.media_sections || {}), [name]: sec } }));
    save((cur) => ({ media_sections: { ...(cur.media_sections || {}), [name]: sec } }));
  };
  const removeMedia = guard('remove', async (name) => {
    await localServer.deleteMedia(c.id, name);
    setMedia((m) => m.filter((x) => x.name !== name));
    await save((cur) => {
      const { [name]: _removed, ...rest } = cur.media_sections || {};
      return { media_sections: rest };
    });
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
        required_hashtags: mission.required_hashtags || [],
        extra_links: storeLinks.map((l) => l.url).filter((u) => !excludedLinks.includes(u)),
      },
      mission,
      place_info: place ? JSON.stringify(place) : '',
      impressions,
      media: media.map((m) => ({ name: m.name, section: sections[m.name] || (m.kind === 'video' ? 'process' : 'etc') })),
      disclosure: { image: disclosure.image, text: disclosure.text || DEFAULT_DISCLOSURE(c.platform) },
    }, setLog);
    await save({ draft: { ...result.draft, version: Date.now() }, validation: result.validation, blog_status: '작성완료' });
  });

  // 초안 수정: 화면은 즉시 바꾸고(setLocal), 저장·재검사는 칸을 벗어날 때(onBlur) 한다
  const changeDraftLocal = (patch) =>
    setLocal((prev) => ({ ...prev, draft: { ...prev.draft, ...patch } }));
  const persistDraft = () =>
    save(async (cur) => ({ draft: cur.draft, validation: await localServer.validate(cur.draft, mission) }));
  const editDraft = (patch) => { changeDraftLocal(patch); return persistDraft(); };
  const changeBlockText = (i, text) =>
    setLocal((prev) => ({
      ...prev,
      draft: { ...prev.draft, blocks: prev.draft.blocks.map((b, j) => (j === i ? { ...b, text } : b)) },
    }));

  const publish = guard('publish', async (really) => {
    if (really && !window.confirm('네이버 블로그에 실제로 발행할까요?')) return;
    await queue.current; // 진행 중인 저장(마지막 문단 수정 등)이 끝난 뒤의 최신 초안으로 올린다
    const cur = cRef.current;
    // 초안을 만든 뒤 바꾼 공정위 배너·문구도 반영한다
    const disc = cur.disclosure || {};
    const finalDraft = {
      ...cur.draft,
      disclosure: { image: disc.image ?? cur.draft.disclosure?.image, text: disc.text || cur.draft.disclosure?.text },
    };
    const r = await localServer.publish(cur.id, finalDraft, really, setLog);
    if (r.published) {
      await save({ blog_status: '발행완료', blog_url: r.url, published_at: new Date().toISOString() });
    } else {
      setLog((l) => [...l, '임시저장 완료 — 네이버 글쓰기의 "저장" 목록에서 확인하세요']);
    }
  });

  if (!c) return null;
  const photos = media.filter((m) => m.kind === 'image');
  const mediaVersion = Object.fromEntries(media.flatMap((m) => [[m.name, m.v], ...(m.gif ? [[m.gif, m.v]] : [])]));
  const videos = media.filter((m) => m.kind === 'video');
  const photoCount = photos.length;

  const tile = (m, previewName, isVideo) => (
    <div key={m.name} className="relative group">
      <img src={fileUrl(c.id, previewName, m.v)} alt="" className="w-full aspect-square object-cover rounded" loading="lazy" />
      {busy === 'mosaic' && <Loader2 className="absolute top-1 left-1 w-4 h-4 animate-spin text-white" />}
      {isVideo && <span className="absolute bottom-7 left-1 text-[10px] bg-black/60 text-white px-1 rounded">GIF</span>}
      <button className="absolute top-1 right-1 bg-black/60 rounded p-0.5 sm:opacity-0 group-hover:opacity-100"
        onClick={() => removeMedia(m.name)} title="삭제"><Trash2 className="w-3 h-3 text-white" /></button>
      <label className="flex items-center gap-1 text-[11px] mt-1">
        <input type="checkbox" checked={!!m.mosaic} disabled={!!busy} onChange={(e) => toggleMosaic(m.name, e.target.checked)} />
        얼굴 모자이크{m.mosaic && m.faces === 0 ? ' (얼굴 없음)' : ''}
      </label>
      <select className="w-full text-[11px] border rounded mt-1" value={sections[m.name] || (isVideo ? 'process' : 'etc')}
        onChange={(e) => setSection(m.name, e.target.value)}>
        {SECTIONS.filter(([k]) => !(isVideo && k === 'cover')).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
      </select>
    </div>
  );


  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            블로그 작업 · {c.name} <BlogStatusBadge status={c.blog_status} />
          </DialogTitle>
        </DialogHeader>

        <div className="text-xs text-slate-500 space-y-0.5">
          <p>리뷰 마감 {c.review_deadline || '-'} · 사진 {mission.min_photos ?? '-'}장 · {mission.min_chars ?? '-'}자 ·
            {' '}키워드 {mission.keywords.join(', ') || '-'}
            {mission.keyword_body_min ? ` (본문 ${mission.keyword_body_min}회↑${mission.keyword_title_min ? ', 제목 포함' : ''})` : ''}</p>
          {mission.required_hashtags?.length > 0 && <p>필수 해시태그: {mission.required_hashtags.map((t) => `#${t.replace(/^#/, '')}`).join(' ')}</p>}
          {mission.must_include?.length > 0 && (
            <details><summary className="cursor-pointer">꼭 넣을 내용 {mission.must_include.length}개</summary>
              <ul className="list-disc pl-4">{mission.must_include.map((m, i) => <li key={i}>{m}</li>)}</ul>
            </details>
          )}
        </div>

        <div className="space-y-3">
          <Step n={1} title="공정위 표시 (글 맨 위)" done={!!(disclosure.image || disclosure.text)}>
            <div className="flex items-start gap-3">
              {disclosure.image ? (
                <img src={fileUrl(c.id, disclosure.image)} alt="공정위 배너" className="h-14 border rounded" />
              ) : <div className="h-14 w-24 border rounded text-[11px] text-slate-400 flex items-center justify-center">배너 없음</div>}
              <div className="flex-1 space-y-1">
                <Input value={disclosure.text ?? DEFAULT_DISCLOSURE(c.platform)}
                  onChange={(e) => setLocal((prev) => ({ ...prev, disclosure: { ...(prev.disclosure || {}), text: e.target.value } }))}
                  onBlur={() => save((cur) => ({ disclosure: { ...(cur.disclosure || {}), text: cur.disclosure?.text ?? DEFAULT_DISCLOSURE(cur.platform) } }))} />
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

          <Step n={2} title="네이버 지도 가게 정보" done={!!c.place_info?.summary}>
            <div className="flex gap-2">
              <Input placeholder="가게 이름 또는 네이버 지도 링크" value={placeUrl}
                onChange={(e) => setPlaceUrl(e.target.value)} />
              <Button size="sm" variant="outline" disabled={!placeUrl.trim() || !!busy} onClick={fetchPlace}>
                {busy === 'place' ? <Loader2 className="w-3 h-3 animate-spin" /> : <MapPin className="w-3 h-3" />}<span className="ml-1">찾아오기</span>
              </Button>
            </div>
            <p className="text-[11px] text-slate-500">가게 이름만 넣어도 네이버 지도에서 찾아와요. 공정위 배너 주소는 ①에 넣어 주세요.</p>
            {c.place_info?.summary && (
              <p className="text-xs text-slate-600 whitespace-pre-line bg-slate-50 rounded p-2">{c.place_info.summary}</p>
            )}
            {storeLinks.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs text-slate-600">가게 링크 — 체크하면 블로그 초반(지도 아래)에 링크 카드로 넣어요</p>
                {storeLinks.map((l) => (
                  <label key={l.url} className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={!excludedLinks.includes(l.url)}
                      onChange={(e) => save((cur) => {
                        const ex = cur.place_info?.excluded_links || [];
                        const next = e.target.checked ? ex.filter((u) => u !== l.url) : [...ex, l.url];
                        return { place_info: { ...cur.place_info, excluded_links: next } };
                      })} />
                    <span className="font-medium">{l.label}</span>
                    <a href={l.url} target="_blank" rel="noreferrer" className="text-blue-600 underline truncate">{l.url}</a>
                  </label>
                ))}
              </div>
            )}
          </Step>

          <Step n={3} title={`사진 (${photoCount}장 / 미션 ${mission.min_photos ?? '-'}장)`}
            done={photoCount >= (mission.min_photos || 1)}>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={mosaicPhotos} onChange={(e) => setMosaicPhotos(e.target.checked)} />
              올릴 때 얼굴 자동 모자이크 <span className="text-[11px] text-slate-500">(체크 안 하면 그대로 올라가요)</span>
            </label>
            <DropZone accept="image/*" busy={busy === 'upload-photo'} onFiles={uploadPhotos}
              label="사진을 끌어다 놓거나 눌러서 고르기" hint="사진앱 체험단 앨범에서 여러 장 한 번에 · 위치정보(GPS) 자동 삭제" />
            {photos.length > 0 && <p className="text-[11px] text-slate-500">사진마다 들어갈 위치(섹션)를 골라 주세요. '커버'는 대표 사진이에요.</p>}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {photos.map((m) => tile(m, m.name, false))}
            </div>
          </Step>

          <Step n={4} title={`영상 → GIF (${videos.length}개)`} done={!mission.video_required || videos.some((v) => v.gif)}>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={mosaicVideos} onChange={(e) => setMosaicVideos(e.target.checked)} />
              올릴 때 얼굴 자동 모자이크 <span className="text-[11px] text-slate-500">(GIF의 모든 장면에서 가려요)</span>
            </label>
            <DropZone accept="video/*" busy={busy === 'upload-video'} onFiles={uploadVideos}
              label="영상을 끌어다 놓거나 눌러서 고르기"
              hint={`앞부분 최대 10초를 GIF로 바꿔서 블로그에 넣어요 (영상 원본은 올리지 않음) · 1개당 30초~1분`} />
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {videos.map((m) => (m.gif ? tile(m, m.gif, true) : null))}
            </div>
          </Step>

          <Step n={5} title="느낀 점 (자세할수록 좋아요)" done={impressions.trim().length > 50}>
            <Textarea rows={6} value={impressions} onChange={(e) => setImpressions(e.target.value)}
              onBlur={() => save({ impressions })}
              placeholder="예) 방문 이유, 상담 과정, 시술/메뉴, 결과, 분위기, 아쉬운 점…" />
          </Step>

          <Step n={6} title="초안 만들기" done={!!draft}>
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
                  <Input value={draft.title} onChange={(e) => changeDraftLocal({ title: e.target.value })}
                    onBlur={persistDraft} />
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
                    <div key={`${draft.version || 0}-${i}`}>
                      {b.type === 'text' && (
                        <Textarea rows={Math.min(8, b.text.split('\n').length + 1)} value={b.text}
                          onChange={(e) => changeBlockText(i, e.target.value)} onBlur={persistDraft}
                          className="text-sm bg-white" />
                      )}
                      {b.type === 'image' && (
                        <div className="flex gap-1 flex-wrap">
                          {b.files.map((f) => <img key={f} src={fileUrl(c.id, f, mediaVersion[f])} alt="" className="h-16 rounded" />)}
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

          <Step n={7} title="네이버에 올리기" done={c.blog_status === '발행완료'}>
            {c.blog_url && <a href={c.blog_url} target="_blank" rel="noreferrer" className="text-sm text-blue-600 underline">{c.blog_url}</a>}
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={!draft || !!busy} onClick={() => publish(false)}>
                <Save className="w-3 h-3 mr-1" />임시저장으로 넣어보기
              </Button>
              <Button size="sm" className="bg-green-600 hover:bg-green-700" disabled={!draft || !!busy} onClick={() => publish(true)}>
                {busy === 'publish' ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Send className="w-3 h-3 mr-1" />}발행하기
              </Button>
            </div>
            {validation && !validation.passed && <p className="text-xs text-red-600">미션 검사에 빠진 항목이 있어요. 수정 후 다시 검사해 주세요. 실제 발행 전에는 최신 가이드로 다시 검사합니다.</p>}
          </Step>

          {log.length > 0 && <ul className="text-xs text-slate-500">{log.map((l, i) => <li key={i}>· {l}</li>)}</ul>}
          {error && <p className="text-sm text-red-600 whitespace-pre-line">{error}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
