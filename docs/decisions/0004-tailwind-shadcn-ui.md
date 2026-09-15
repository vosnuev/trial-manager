# 0004. UI 스타일링으로 Tailwind + shadcn/ui 선택

## 상태
✅ 수락 (2026-09-16)

## 컨텍스트
이전 Base44 빌더는 자체 디자인 시스템을 제공했지만, 자체 호스팅으로 전환하면서 **외부 의존성 없이 자유롭게 커스터마이징 가능한 UI 시스템**이 필요했다.

비유: 인테리어 — 기본 구조(벽/바닥)는 직접 짓고, 가구(컴포넌트)는 마음대로 들이고 바꾸는 방식.

## 고려한 옵션

| 옵션 | 한 줄 설명 | 커스터마이징 | 번들 크기 |
|------|------|------|------|
| **Tailwind + shadcn/ui** | Utility-first CSS + 복사-붙여넣기 컴포넌트 | ⭐⭐⭐⭐⭐ | 🟢 작음 |
| Material-UI (MUI) | Google Material Design | 🟡 보통 | 🔴 큼 |
| Chakra UI | 모듈식 디자인 시스템 | 🟡 보통 | 🟡 보통 |
| Ant Design | 알리바바 디자인 | 🟡 보통 | 🔴 큼 |
| 직접 CSS | 바닐라 CSS | ⭐⭐⭐⭐⭐ | 🟢 매우 작음 |

## 결정
**Tailwind CSS + shadcn/ui (Radix UI 기반)**를 선택했다.

## 이유

### Tailwind CSS
1. **Utility-first** — `className="flex items-center gap-2 px-4"` 한 줄로 스타일링. CSS 파일 안 만들고 inline으로 끝남
2. **디자인 토큰 시스템** — 색상, 간격, 폰트를 `tailwind.config.js`에서 중앙 관리
3. **Tree-shaking** — 사용한 클래스만 번들에 포함 (결과물 작음)
4. **Purging** — `content: ['./src/**/*.{js,jsx}']`로 정의된 파일만 스캔

### shadcn/ui (Radix UI 기반)
1. **복사-붙여넣기 패턴** — npm 패키지가 아니라 `src/components/ui/button.tsx` 파일을 직접 추가 → **소유권이 우리에게**
2. **Radix UI 위에 빌드** — 접근성 (ARIA), 키보드 네비게이션, 포커스 관리 자동
3. **Tailwind로 스타일링** — 우리가 100% 커스터마이징 가능
4. **의존성 최소화** — npm install이 가벼움

## 트레이드오프

**얻은 것**:
- 디자인 시스템 100% 우리 통제 (누가 멋대로 바꿀 수 없음)
- 컴포넌트 소스가 우리 repo에 → 디버깅 쉬움
- 접근성 무료 (Radix가 처리)
- 번들 크기 작음 (사용한 컴포넌트만 포함)

**잃은 것**:
- 초기 셋업 시간 — shadcn 컴포넌트 10여 개를 직접 추가
- 컴포넌트 추가/수정 시 직접 관리 필요 (npm update 같은 자동 업그레이드 없음)
- Tailwind 클래스 기억해야 함 (HTML이 길어 보임)

## 대안 (왜 안 골랐나)

### Material-UI (MUI)
- 디자인이 Google Material에 종속 (우리 앱은 따뜻한 색감 → 안 어울림)
- 번들 큼 (Emotion CSS-in-JS 포함)
- 커스터마이징하려면 `theme` 객체 깊게 파야 함

### Chakra UI
- 모듈식이라 좋지만, Material-UI처럼 디자인 시스템 강함
- 한국어 자료 적음

### Ant Design
- 알리바바 디자인 (중국 B2B 느낌) → B2C 앱에 부적합
- 번들 매우 큼
- 디자인 변경 어려움

### 직접 CSS
- 초기 셋업 쉬움
- **하지만** 일관성 유지 어렵고, 컴포넌트별 상태 관리 (hover/focus/disabled) 직접 다 구현해야 함

## 프로젝트에서의 사용

```jsx
// src/components/ui/button.jsx
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-orange-500 text-white hover:bg-orange-600',
        outline: 'border border-slate-200 hover:bg-slate-100',
        ghost: 'hover:bg-slate-100',
      },
      size: {
        sm: 'h-9 px-3 text-sm',
        md: 'h-10 px-4',
        lg: 'h-11 px-6 text-lg',
      },
    },
    defaultVariants: { variant: 'default', size: 'md' },
  }
);
```

```css
/* src/index.css */
@tailwind base;
@tailwind components;
@tailwind utilities;
```

## 설정 가이드

Tailwind v3 + PostCSS:

```bash
npm install -D tailwindcss postcss autoprefixer tailwindcss-animate
```

```js
// tailwind.config.js
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {} },
  plugins: [require('tailwindcss-animate')],
};
```

shadcn 컴포넌트는 [ui.shadcn.com](https://ui.shadcn.com)에서 복사-붙여넣기.

## 관련 코드
- `tailwind.config.js` — Tailwind 설정
- `postcss.config.js` — PostCSS 설정
- `src/index.css` — Tailwind directives + 전역 스타일
- `src/lib/utils.js` — `cn()` 유틸 (clsx + tailwind-merge)
- `src/components/ui/*` — shadcn 컴포넌트 (예정)