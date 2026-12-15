/**
 * 배포본(Vercel)에서 쓰는 접근 토큰 재시도 fetch.
 * 브라우저 API(fetch·localStorage·prompt)를 주입받아 node 테스트에서도 돌릴 수 있게 했다.
 *
 * 동작:
 *   - 저장된 토큰이 있으면 헤더에 붙여 보낸다.
 *   - 401이면 그 토큰을 지우고, 입력창을 한 번 띄워 새 토큰으로 한 번만 다시 보낸다.
 *   - 동시에 401이 여러 개 나도 입력창은 하나만 띄운다(single-flight).
 *   - 사용자가 취소하면 1분 동안은 다시 묻지 않는다(연속 입력창 방지). 그 뒤 요청에서 다시 묻는다.
 *   - interactive: false(폴링)는 입력창을 띄우지 않는다.
 *   - enabled: false(로컬 dev·preview, Vite 프록시가 토큰을 붙임)면 아무것도 하지 않는다.
 */
const DECLINE_COOLDOWN_MS = 60_000;

export function isLocalHost(hostname) {
  return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname);
}

export function createTokenFetch({ fetchFn, storage, promptFn, key, header, enabled = true, now = () => Date.now() }) {
  let pending = null;
  let declinedAt = null;

  function ask() {
    if (declinedAt !== null && now() - declinedAt < DECLINE_COOLDOWN_MS) return Promise.resolve('');
    if (!pending) {
      pending = Promise.resolve()
        .then(() => {
          const token = String(promptFn() ?? '').trim();
          if (token) { storage.set(key, token); declinedAt = null; }
          else declinedAt = now();
          return token;
        })
        .finally(() => { pending = null; });
    }
    return pending;
  }

  async function send(url, init, token) {
    const headers = { ...(init.headers || {}) };
    if (token) headers[header] = token;
    return fetchFn(url, { ...init, headers });
  }

  return async function tokenFetch(url, init = {}, { interactive = true } = {}) {
    if (!enabled) return fetchFn(url, init);

    const sent = storage.get(key);
    let res = await send(url, init, sent);
    if (res.status !== 401) return res;

    // 다른 요청이 그 사이 새 토큰을 저장했을 수 있으니, 내가 보낸 토큰일 때만 지운다.
    if (sent && storage.get(key) === sent) storage.remove(key);

    let token = storage.get(key);
    if (!token) {
      if (!interactive) return res;
      token = await ask();
      if (!token) return res;
    }

    res = await send(url, init, token);
    if (res.status === 401 && storage.get(key) === token) storage.remove(key);
    return res;
  };
}
