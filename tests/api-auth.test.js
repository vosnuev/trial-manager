// Vercel 서버리스 DB 프록시(api/db/[...slug].js)의 토큰 검사 테스트.
// 실행: node --test tests/
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { checkApiToken } from '../api/_auth.js';

function fakeRes() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
    end() { return this; },
  };
}

const ORIGINAL = process.env.TRIAL_API_TOKEN;
beforeEach(() => { process.env.TRIAL_API_TOKEN = 'test-token-0123456789abcdef0123456789'; });
afterEach(() => {
  if (ORIGINAL === undefined) delete process.env.TRIAL_API_TOKEN;
  else process.env.TRIAL_API_TOKEN = ORIGINAL;
});

test('토큰 헤더가 없으면 401', () => {
  const res = fakeRes();
  assert.equal(checkApiToken({ headers: {} }, res), false);
  assert.equal(res.statusCode, 401);
});

test('토큰이 틀리면 401', () => {
  const res = fakeRes();
  assert.equal(checkApiToken({ headers: { 'x-trial-token': 'wrong' } }, res), false);
  assert.equal(res.statusCode, 401);
});

test('길이가 같은 틀린 토큰도 401', () => {
  const res = fakeRes();
  assert.equal(checkApiToken({ headers: { 'x-trial-token': 'test-token-0123456789abcdef012345678X' } }, res), false);
  assert.equal(res.statusCode, 401);
});

test('토큰이 맞으면 통과', () => {
  const res = fakeRes();
  assert.equal(checkApiToken({ headers: { 'x-trial-token': 'test-token-0123456789abcdef0123456789' } }, res), true);
  assert.equal(res.statusCode, 200);
});

test('서버에 토큰이 설정되지 않으면 열어 두지 않고 503', () => {
  delete process.env.TRIAL_API_TOKEN;
  const res = fakeRes();
  assert.equal(checkApiToken({ headers: { 'x-trial-token': '' } }, res), false);
  assert.equal(res.statusCode, 503);
});

test('배열 헤더(중복 헤더)는 거부', () => {
  const res = fakeRes();
  assert.equal(checkApiToken({ headers: { 'x-trial-token': ['test-token-0123456789abcdef0123456789', 'x'] } }, res), false);
  assert.equal(res.statusCode, 401);
});

test('DB 프록시: 토큰 없는 DELETE는 Supabase에 닿기 전에 401', async () => {
  process.env.SUPABASE_URL = 'http://127.0.0.1:9';
  process.env.SUPABASE_SECRET_KEY = 'unused-in-test';
  const { default: handler } = await import('../api/db/[...slug].js');
  const res = fakeRes();
  await handler({ method: 'DELETE', query: { slug: ['campaigns', 'abc'] }, headers: {}, url: '/api/db/campaigns/abc' }, res);
  assert.equal(res.statusCode, 401);
});

test('DB 프록시: 응답에 Access-Control-Allow-Origin * 를 붙이지 않음', async () => {
  const { default: handler } = await import('../api/db/[...slug].js');
  const res = fakeRes();
  await handler({ method: 'GET', query: { slug: ['campaigns'] }, headers: {}, url: '/api/db/campaigns' }, res);
  assert.notEqual(res.headers['access-control-allow-origin'], '*');
});

test('환경변수 앞뒤 공백·줄바꿈은 무시하고 비교', () => {
  process.env.TRIAL_API_TOKEN = '  test-token-0123456789abcdef0123456789\n';
  const res = fakeRes();
  assert.equal(checkApiToken({ headers: { 'x-trial-token': 'test-token-0123456789abcdef0123456789' } }, res), true);
});

test('서버 토큰이 32자 미만이면 약한 설정으로 보고 503', () => {
  process.env.TRIAL_API_TOKEN = 'short-token';
  const res = fakeRes();
  assert.equal(checkApiToken({ headers: { 'x-trial-token': 'short-token' } }, res), false);
  assert.equal(res.statusCode, 503);
});

test('DB 프록시: 토큰 없는 GET(목록 읽기)도 401', async () => {
  const { default: handler } = await import('../api/db/[...slug].js');
  const res = fakeRes();
  await handler({ method: 'GET', query: { slug: ['campaigns'] }, headers: {}, url: '/api/db/campaigns' }, res);
  assert.equal(res.statusCode, 401);
});

test('DB 프록시: OPTIONS는 토큰 없이 204', async () => {
  const { default: handler } = await import('../api/db/[...slug].js');
  const res = fakeRes();
  await handler({ method: 'OPTIONS', query: {}, headers: {}, url: '/api/db/campaigns' }, res);
  assert.equal(res.statusCode, 204);
});
