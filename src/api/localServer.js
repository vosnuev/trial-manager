/**
 * 맥에서 도는 로컬 서버(local-server) 호출.
 * Vite 개발 서버가 /local-api → 127.0.0.1:8787 로 넘겨준다 (아이폰도 같은 경로).
 */
import { createTokenFetch, isLocalHost } from './tokenFetch';

const BASE = '/local-api';
// Vercel 배포본에는 프록시가 없으므로, 401이면 배포용 토큰(TRIAL_API_TOKEN)을
// 한 번 입력받아 이 기기의 localStorage에 저장하고 같은 요청을 다시 보낸다.
// 동작 세부(동시 401·취소·틀린 토큰 삭제)는 tokenFetch.js와 tests/token-fetch.test.js 참고.
const tokenFetch = createTokenFetch({
  // dev와 로컬 preview(127.0.0.1)에서는 Vite 프록시가 토큰을 붙이므로 입력창을 끈다.
  enabled: !import.meta.env.DEV && !isLocalHost(window.location.hostname),
  key: 'trial-api-token',
  header: 'X-Trial-Token',
  fetchFn: (url, init) => fetch(url, init),
  storage: {
    get: (k) => { try { return window.localStorage.getItem(k) || ''; } catch { return ''; } },
    set: (k, v) => { try { window.localStorage.setItem(k, v); } catch { /* 저장 불가 */ } },
    remove: (k) => { try { window.localStorage.removeItem(k); } catch { /* 무시 */ } },
  },
  promptFn: () => window.prompt('서버 접근 토큰을 입력해 주세요 (Vercel 환경변수 TRIAL_API_TOKEN 값).'),
});

export async function localRequest(path, opts) {
  return request(path, opts);
}

async function request(path, { method = 'GET', json, body, interactive = true } = {}) {
  const headers = {};
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await tokenFetch(`${BASE}${path}`, {
      method,
      headers,
      body: json !== undefined ? JSON.stringify(json) : body,
    }, { interactive });
  } catch {
    throw new Error('로컬 서버에 연결할 수 없어요. 맥에서 서버가 켜져 있는지 확인해 주세요.');
  }
  if (!res.ok) {
    let detail = res.statusText;
    try { detail = (await res.json()).detail || detail; } catch { /* 본문 없음 */ }
    const error = new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    error.status = res.status; // react-query가 401은 재시도하지 않도록
    throw error;
  }
  return res.json();
}

/**
 * job이 끝날 때까지 기다린다. onLog로 진행 메시지를 받는다.
 * 잠깐 연결이 끊겨도(아이폰 네트워크 등) 몇 번 다시 묻고, 전체 대기 시간 상한을 둔다.
 * 서버의 job은 계속 돌아가므로 여기서 실패해도 '실패'라고 단정하지 않는다.
 */
export async function waitJob(jobId, onLog, intervalMs = 1500, maxWaitMs = 35 * 60 * 1000) {
  const started = Date.now();
  let misses = 0;
  for (;;) {
    let job;
    try {
      job = await request(`/api/jobs/${jobId}`, { interactive: false }); // 폴링 중에는 입력창을 띄우지 않음
      misses = 0;
    } catch (e) {
      if (++misses > 5) throw new Error(`진행 상황을 확인할 수 없어요 (${e.message}). 작업은 맥에서 계속 진행 중일 수 있어요.`);
    }
    if (job) {
      onLog?.(job.log);
      if (job.status === 'done') return job.result;
      if (job.status === 'error') throw new Error(job.error);
    }
    if (Date.now() - started > maxWaitMs) throw new Error('작업이 너무 오래 걸려요. 맥에서 상태를 확인해 주세요.');
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

async function runJob(path, json, onLog) {
  const { job } = await request(path, { method: 'POST', json });
  return waitJob(job, onLog);
}

// v: 파일이 바뀌면(모자이크 켜기/끄기) 브라우저 캐시 대신 새로 받게 한다
export const fileUrl = (cid, name, v) =>
  (name ? `${BASE}/files/${cid}/${encodeURIComponent(name)}${v ? `?v=${v}` : ''}` : null);

export const localServer = {
  health: () => request('/health'),
  loginSites: () => request('/api/login-sites'),
  openLoginWindow: (sites, onLog) => runJob('/api/login-window', { sites }, onLog),
  importCampaign: (payload, onLog) =>
    runJob('/api/import', typeof payload === 'string' ? { url: payload } : payload, onLog),
  // 네이버 지도 링크 또는 가게 이름
  placeInfo: (input, onLog) => {
    const v = input.trim();
    return runJob('/api/place', /^https?:\/\//.test(v) ? { url: v } : { query: v }, onLog);
  },
  listMedia: (cid) => request(`/api/campaigns/${cid}/media`),
  uploadMedia: (cid, files, mosaic = false) => {
    const fd = new FormData();
    [...files].forEach((f) => fd.append('files', f));
    fd.append('mosaic', mosaic ? 'true' : 'false');
    return request(`/api/campaigns/${cid}/media`, { method: 'POST', body: fd });
  },
  setMosaic: (cid, name, on) =>
    request(`/api/campaigns/${cid}/media/${encodeURIComponent(name)}/mosaic`, { method: 'POST', json: { on } }),
  deleteMedia: (cid, name) =>
    request(`/api/campaigns/${cid}/media/${encodeURIComponent(name)}`, { method: 'DELETE' }),
  setDisclosure: (cid, raw) => request(`/api/campaigns/${cid}/disclosure`, { method: 'POST', json: { raw } }),
  uploadDisclosureImage: (cid, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request(`/api/campaigns/${cid}/disclosure/image`, { method: 'POST', body: fd });
  },
  makeDraft: (cid, payload, onLog) => runJob(`/api/campaigns/${cid}/draft`, payload, onLog),
  validate: (draft, mission) => request('/api/validate', { method: 'POST', json: { draft, mission } }),
  publish: (cid, draft, publish, onLog) =>
    runJob(`/api/campaigns/${cid}/publish`, { draft, publish }, onLog),
};
