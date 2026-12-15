// 브라우저 토큰 재시도 로직(src/api/tokenFetch.js) 테스트. 실행: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTokenFetch } from '../src/api/tokenFetch.js';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get: (k) => map.get(k) || '',
    set: (k, v) => map.set(k, v),
    remove: (k) => map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

// good 토큰이 붙은 요청만 200, 나머지는 401
function fakeServer(good) {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url, init });
    return { status: init.headers?.['X-Trial-Token'] === good ? 200 : 401 };
  };
  return { fetchFn, calls };
}

const base = { key: 'k', header: 'X-Trial-Token' };

test('저장된 토큰이 맞으면 입력창 없이 통과', async () => {
  const { fetchFn } = fakeServer('good');
  let prompts = 0;
  const f = createTokenFetch({ ...base, fetchFn, storage: memoryStorage({ k: 'good' }), promptFn: () => { prompts++; return ''; } });
  assert.equal((await f('/a')).status, 200);
  assert.equal(prompts, 0);
});

test('401 → 입력창 → 토큰을 붙여 한 번 재시도하고 저장', async () => {
  const { fetchFn, calls } = fakeServer('good');
  const storage = memoryStorage();
  const f = createTokenFetch({ ...base, fetchFn, storage, promptFn: () => ' good ' });
  assert.equal((await f('/a', { method: 'POST', body: 'x' })).status, 200);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].init.body, 'x');
  assert.equal(storage.get('k'), 'good');
});

test('입력을 취소하면 재시도하지 않고, 잠시 동안은 다시 묻지 않음', async () => {
  const { fetchFn, calls } = fakeServer('good');
  let prompts = 0;
  const f = createTokenFetch({ ...base, fetchFn, storage: memoryStorage(), promptFn: () => { prompts++; return null; } });
  assert.equal((await f('/a')).status, 401);
  assert.equal((await f('/b')).status, 401);
  assert.equal(prompts, 1);
  assert.equal(calls.length, 2);
});

test('재시도도 401이면 한 번만 실패하고 틀린 토큰은 저장소에서 지움', async () => {
  const { fetchFn, calls } = fakeServer('good');
  const storage = memoryStorage({ k: 'stale' });
  const f = createTokenFetch({ ...base, fetchFn, storage, promptFn: () => 'wrong' });
  assert.equal((await f('/a')).status, 401);
  assert.equal(calls.length, 2);
  assert.equal(storage.get('k'), '');
});

test('동시에 401이 여러 개 나도 입력창은 한 번', async () => {
  const { fetchFn } = fakeServer('good');
  let prompts = 0;
  const f = createTokenFetch({ ...base, fetchFn, storage: memoryStorage(), promptFn: () => { prompts++; return 'good'; } });
  const results = await Promise.all([f('/a'), f('/b'), f('/c')]);
  assert.deepEqual(results.map((r) => r.status), [200, 200, 200]);
  assert.equal(prompts, 1);
});

test('interactive: false(폴링)면 401이어도 입력창을 띄우지 않음', async () => {
  const { fetchFn } = fakeServer('good');
  let prompts = 0;
  const f = createTokenFetch({ ...base, fetchFn, storage: memoryStorage(), promptFn: () => { prompts++; return 'good'; } });
  assert.equal((await f('/jobs/1', {}, { interactive: false })).status, 401);
  assert.equal(prompts, 0);
});

test('enabled: false(로컬 개발)면 저장된 토큰을 보내지 않고 입력창도 없음', async () => {
  const { fetchFn, calls } = fakeServer('good');
  let prompts = 0;
  const f = createTokenFetch({ ...base, enabled: false, fetchFn, storage: memoryStorage({ k: 'good' }), promptFn: () => { prompts++; return 'good'; } });
  assert.equal((await f('/a')).status, 401);
  assert.equal(calls[0].init.headers?.['X-Trial-Token'], undefined);
  assert.equal(prompts, 0);
});

test('503(서버 설정 없음)은 입력창을 띄우지 않음', async () => {
  let prompts = 0;
  const f = createTokenFetch({ ...base, fetchFn: async () => ({ status: 503 }), storage: memoryStorage(), promptFn: () => { prompts++; return 'x'; } });
  assert.equal((await f('/a')).status, 503);
  assert.equal(prompts, 0);
});

test('취소 후 1분이 지나면 다시 물어서 복구할 수 있음', async () => {
  const { fetchFn } = fakeServer('good');
  let t = 0;
  const answers = [null, 'good'];
  let prompts = 0;
  const f = createTokenFetch({ ...base, fetchFn, storage: memoryStorage(), now: () => t, promptFn: () => answers[prompts++] });
  assert.equal((await f('/a')).status, 401);
  t = 30_000;
  assert.equal((await f('/b')).status, 401);
  assert.equal(prompts, 1);
  t = 61_000;
  assert.equal((await f('/c')).status, 200);
  assert.equal(prompts, 2);
});

test('isLocalHost: 로컬 주소만 true', async () => {
  const { isLocalHost } = await import('../src/api/tokenFetch.js');
  for (const h of ['localhost', '127.0.0.1', '[::1]', '::1']) assert.equal(isLocalHost(h), true, h);
  for (const h of ['trial.vercel.app', 'mac.tail1234.ts.net', '']) assert.equal(isLocalHost(h), false, h);
});
