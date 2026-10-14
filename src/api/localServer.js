/**
 * 맥에서 도는 로컬 서버(local-server) 호출.
 * Vite 개발 서버가 /local-api → 127.0.0.1:8787 로 넘겨준다 (아이폰도 같은 경로).
 */
const BASE = '/local-api';
const TOKEN = import.meta.env.VITE_TRIAL_LOCAL_TOKEN || '';

async function request(path, { method = 'GET', json, body } = {}) {
  const headers = { 'X-Trial-Token': TOKEN };
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: json !== undefined ? JSON.stringify(json) : body,
    });
  } catch {
    throw new Error('로컬 서버에 연결할 수 없어요. 맥에서 서버가 켜져 있는지 확인해 주세요.');
  }
  if (!res.ok) {
    let detail = res.statusText;
    try { detail = (await res.json()).detail || detail; } catch { /* 본문 없음 */ }
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
  }
  return res.json();
}

/** job을 끝날 때까지 기다린다. onLog로 진행 메시지를 받는다. */
export async function waitJob(jobId, onLog, intervalMs = 1500) {
  for (;;) {
    const job = await request(`/api/jobs/${jobId}`);
    onLog?.(job.log);
    if (job.status === 'done') return job.result;
    if (job.status === 'error') throw new Error(job.error);
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

async function runJob(path, json, onLog) {
  const { job } = await request(path, { method: 'POST', json });
  return waitJob(job, onLog);
}

export const fileUrl = (cid, name) =>
  name ? `${BASE}/files/${cid}/${encodeURIComponent(name)}?token=${encodeURIComponent(TOKEN)}` : null;

export const localServer = {
  health: () => request('/health'),
  importCampaign: (url, onLog) => runJob('/api/import', { url }, onLog),
  placeInfo: (url, onLog) => runJob('/api/place', { url }, onLog),
  listMedia: (cid) => request(`/api/campaigns/${cid}/media`),
  uploadMedia: (cid, files) => {
    const fd = new FormData();
    [...files].forEach((f) => fd.append('files', f));
    return request(`/api/campaigns/${cid}/media`, { method: 'POST', body: fd });
  },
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
