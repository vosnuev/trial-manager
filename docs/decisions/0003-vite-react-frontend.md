# 0003. 프론트엔드로 Vite + React 선택

## 상태
✅ 수락 (2026-09-16)

## 컨텍스트
GitHub에서 직접 빌드/배포하려면 프론트엔드 빌드 도구가 필요하다. 기존 Base44 빌더의 추상화 없이 직접 코드를 작성/빌드/실행할 환경이 필요했다.

비유: **식당 키친**을 직접 차리는 거. 가스레인지(Oven)와 도마(번들러), 칼(언어)을 골라야 함.

## 고려한 옵션

| 옵션 | 한 줄 설명 | 빌드 속도 | 생태계 |
|------|------|------|------|
| **Vite + React** | 차세대 번들러 + React | ⚡ 매우 빠름 | 🟢 활발 |
| Next.js | React 풀스택 프레임워크 | 🟡 보통 | 🟢 활발 |
| CRA (Create React App) | 기존 표준 | 🔴 느림 (2023년 deprecated) | 🟡 유지보수만 |
| Astro + React | 정적 사이트 중심 | ⚡ 빠름 | 🟡 React는 일부 |

## 결정
**Vite + React 18**을 선택했다.

## 이유
1. **빌드 속도가 압도적** — esbuild 기반, HMR (Hot Module Replacement) < 100ms. 개발 경험이 매우 빠름
2. **번들 크기 작음** — tree-shaking + Rollup 기반 production build
3. **순수 React + JSX** — Next.js처럼 라우팅/SSR을 강제하지 않아 유연함 (이 앱은 SPA로 충분)
4. **Vite 생태계** — `@vitejs/plugin-react`, path alias, env 변수 자동 처리 모두 내장
5. **단순함** — `vite.config.js` 하나면 충분 (Next.js는 별도 설정 파일 많음)

## 트레이드오프

**얻은 것**:
- 개발 서버 시작 < 1초
- 코드 변경 시 즉시 반영
- 설정이 단순 (`vite.config.js` 20줄)
- 빌드 결과물 작음 (~770KB → gzip 200KB)

**잃은 것**:
- SSR/SSG 없음 (필요 시 Next.js나 Astro로 마이그레이션)
- SEO에 불리 (검색 엔진 크롤러가 JS 실행 어려움). 이 앱은 로그인 필수 → SEO 중요도 ↓
- 라우팅을 직접 설정해야 함 (React Router 사용)

## 대안 (왜 안 골랐나)

### Next.js
- SSR/SSG 지원 — SEO 유리, 첫 페이지 로딩 빠름
- **하지만**: 라우팅 강제 (app/ 디렉토리), 서버 컴포넌트 개념 학습 곡선, 설정 복잡
- **이 앱은**: 로그인 필수 + 단일 페이지 + SPA로 충분 → Next.js는 오버킬

### CRA (Create React App)
- **2023년 공식 deprecated** — 더 이상 권장하지 않음
- 빌드 속도 느림 (Webpack 기반)
- Vite가 사실상 후계자

### Astro
- 정적 사이트 + 부분 React (islands)
- 마케팅 페이지, 블로그에 최적
- **이 앱은** 인터랙티브가 많고 상태 관리가 무거움 → Astro는 부적합

## 프로젝트에서의 사용

```json
// package.json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  }
}
```

```js
// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
});
```

## 설정 가이드

```bash
npm install  # @vitejs/plugin-react, react, react-dom 자동 설치
npm run dev  # http://localhost:5173
npm run build  # dist/ 폴더에 빌드 결과물
```

## 관련 코드
- `vite.config.js` — Vite 설정 (path alias, React plugin)
- `package.json` — scripts
- `jsconfig.json` — TypeScript 경로 매핑
- `index.html` — Vite 표준 진입점