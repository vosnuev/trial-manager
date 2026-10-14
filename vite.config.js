import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import os from 'os';

// 로컬 서버(local-server)가 만든 토큰을 개발 서버에 주입한다. 파일은 ~/.trial-automation/local-token (git 밖)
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
  define: {
    'import.meta.env.VITE_TRIAL_LOCAL_TOKEN': JSON.stringify(localToken),
  },
  server: {
    port: 5173,
    // 아이폰은 `tailscale serve`로 접속한다 → 외부 네트워크에는 열지 않는다
    host: '127.0.0.1',
    proxy: {
      '/local-api': { target: 'http://127.0.0.1:8787', rewrite: (p) => p.replace(/^\/local-api/, '') },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});
