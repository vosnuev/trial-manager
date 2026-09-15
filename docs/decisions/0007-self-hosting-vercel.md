# 0007. 배포로 Vercel/Netlify (자체 호스팅) 선택

## 상태
✅ 수락 (2026-09-16)

## 컨텍스트
Base64에서 벗어나는 가장 큰 이유가 **외부 플랫폼 종속**. 앞으로는 GitHub에 푸시하면 자동으로 배포되어야 한다.

비유: 월세(Base44)에서 벗어나, 자기 집(자체 호스팅)을 지어서 GitHub과 연결하면 자동으로 입주.

## 고려한 옵션

| 옵션 | 한 줄 설명 | 무료 tier | GitHub 연동 |
|------|------|------|------|
| **Vercel** | Next.js 만든 회사, 정적+서버리스 | ⭐ 100GB 대역폭/월 | ⭐ 자동 |
| **Netlify** | 정적+함수 호스팅的老牌 | ⭐ 100GB 대역폭/월 | ⭐ 자동 |
| GitHub Pages | GitHub 기본 정적 호스팅 | ⭐ 무제한 (public repo) | ⭐ 자동 |
| Cloudflare Pages | CDN + Workers | ⭐ 무제한 | ⭐ 자동 |
| 직접 서버 (VPS) | EC2, DigitalOcean 등 | ❌ 유료 (월 $5+) | 🟡 직접 |

## 결정
**Vercel** (또는 Netlify) — 우선 Vercel 추천, Netlify는 백업 옵션.

## 이유
1. **GitHub 자동 배포** — main 브랜치에 푸시하면 자동으로 빌드 + 배포 (CI/CD 설정 불필요)
2. **Preview deployments** — PR마다 임시 URL 생성 (변경사항 미리보기)
3. **환경 변수 UI** — .env 파일을 Vercel 대시보드에서 안전하게 설정
4. **무료 tier 충분** — 100GB 대역폭/월, 6000 빌드 분/월 (개인 프로젝트엔 충분)
5. **Vite 자동 인식** — `npm run build` + `dist/` 자동 설정
6. **HTTPS 자동** — Let's Encrypt 인증서 자동 발급

## 트레이드오프

**얻은 것**:
- git push 한 번으로 배포 끝
- PR마다 자동으로 임시 도메인 생성 (리뷰어 공유)
- 글로벌 CDN (한국/미국/유럽 어디서나 빠름)
- SSL 인증서 자동

**잃은 것**:
- 자체 서버보다 약간 느릴 수 있음 (cold start)
- 일부 제한 (함수 실행 시간 10초, 요청 본문 4.5MB 등)
- Vercel이 죽으면 내 사이트도 죽음 (vendor lock-in)

## Vercel 배포 단계

1. [vercel.com](https://vercel.com) → GitHub 계정 연결
2. **Import Project** → `vosnuev/trial-manager` 선택
3. **Configure Project**:
   - Framework Preset: **Vite** 자동 감지
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. **Environment Variables**:
   ```
   VITE_SUPABASE_URL=https://xxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhb...
   VITE_KAKAO_REST_API_KEY=abc123...
   ```
5. **Deploy** 클릭 → 1~2분 후 URL 생성
6. **Custom Domain** (선택): Settings → Domains → 본인 도메인 연결

이후 `git push` 한 번으로 자동 배포됨.

## GitHub Actions로 백업 배포 (선택)

Vercel을 백업으로 두고, GitHub Actions로도 배포 가능:

```yaml
# .github/workflows/deploy.yml
name: Deploy
on:
  push:
    branches: [main]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18
      - run: npm ci
      - run: npm run build
      - uses: actions/upload-artifact@v3
        with:
          name: dist
          path: dist
```

## 대안 (왜 안 골랐나)

### GitHub Pages
- **오직 정적 호스팅** — SPA 라우팅이 작동 안 함 (404 처리)
- React Router의 클라이언트 라우팅은 작동하지만, 새로고침 시 404
- 무료지만 SPA에 약간 불편

### Cloudflare Pages
- 무료, 빠름
- **하지만**: Vercel만큼 GitHub 통합이 매끄럽지 않음 (Wrangler 설정 필요)

### 직접 VPS
- **오버킬** — 작은 앱에 서버 관리/보안 패치/SSL 인증서 갱신 다 직접
- 비용 발생
- 작은 앱에는 시간 낭비

## 비용 예측

이 앱의 트래픽 (개인 사용자 몇 명)을 기준으로:

| 서비스 | 무료 한도 | 예상 사용량 | 비용 |
|------|------|------|------|
| Vercel | 100GB/월 | < 1GB/월 | $0 |
| Supabase | 500MB DB, 50K MAU | < 10MB, < 10명 | $0 |
| Kakao Geocoding | 300만건/월 | < 100건/월 | $0 |
| **총합** | | | **$0/월** |

트래픽이 커지면 Supabase Pro ($25/월) 또는 Vercel Pro ($20/월)로 전환 고려.

## 관련 도구
- Vercel 대시보드: https://vercel.com/dashboard
- Supabase 대시보드: https://app.supabase.com
- Kakao Developers: https://developers.kakao.com