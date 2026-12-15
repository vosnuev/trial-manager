import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import os from 'os';

// 로컬 서버(local-server)가 만든 토큰. 파일은 ~/.trial-automation/local-token (git 밖)
// 서버를 먼저 켜야 파일이 생긴다 (scripts/dev.sh가 순서를 지킨다)
const tokenFile = path.join(os.homedir(), '.trial-automation', 'local-token');
const localToken = fs.existsSync(tokenFile) ? fs.readFileSync(tokenFile, 'utf8').trim() : '';

// Vite config — Base44 플러그인 제거, 자체 호스팅용
// path alias '@' → './src'
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    // 아이폰은 `tailscale serve`로 접속한다 → 외부 네트워크에는 열지 않는다
    host: '127.0.0.1',
    proxy: {
      // 토큰은 여기(맥)에서만 붙인다 → 브라우저 번들·URL·로그에 남지 않는다
      '/local-api': {
        target: 'http://127.0.0.1:8787',
        rewrite: (p) => p.replace(/^\/local-api/, ''),
        // headers 옵션은 브라우저가 보낸 같은 이름의 헤더와 합쳐져 두 줄이 될 수 있다.
        // setHeader로 덮어써서 항상 로컬 토큰 하나만 전달한다.
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => proxyReq.setHeader('X-Trial-Token', localToken));
        },
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});
