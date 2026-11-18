# trial-manager-blog — 에이전트 지침 (모든 에이전트 공통)

기획 문서는 `docs/PLAN.md` (v0.2, 2026-10-13 기록), 기술 결정은 `docs/decisions/`.

## 로컬 데이터 위치 (git 밖)

| 용도 | 경로 | 변경 |
|---|---|---|
| 캠페인 데이터·사진 | `~/.trial-automation/campaigns` | `TRIAL_DATA_DIR` |
| 로그인 브라우저 프로필 | `~/.trial-automation/browser-profile` | `TRIAL_PROFILE_DIR` |
| 웹앱 ↔ 로컬 서버 토큰 | `~/.trial-automation/local-token` | `TRIAL_LOCAL_TOKEN` |

개인 사진과 세션이 들어 있으니 레포로 복사하거나 커밋하지 않는다.

## 체험단 후기 글쓰기

체험단·맛집·카페·뷰티 후기는 **`.claude/skills/naver-review-writer/SKILL.md`** 를 그대로 따른다.
Claude가 아닌 에이전트(Codex, Gemini 등)도 글을 쓰기 전에 이 파일을 먼저 읽는다.

- 입력: 사용자가 주는 **체험단 정보(업체명, 키워드, 캠페인 가이드) + 직접 쓴 글이나 느낌 메모 + 사진**
- 목표: 네이버 AI 브리핑 인용, 홈피드 노출
- 근거: naeo 블로그 진단(2026-11-17, 블로그 hi---0)
  - 비교·선택지 2/10 → **표 1개 이상 필수** (가게 정보표, 메뉴 비교표, 주문 전 필독표)
  - 실제 결과·근거 3/10 → 웨이팅 분, 도보 거리, 가격, 양을 숫자로
  - 독자·목적 4/10 → 도입 3줄 안에 결론과 "누구에게 맞는지"
  - 제목은 검색형 + 궁금증형(홈피드) + 비교형 후보 3개
- 도구: naeo MCP — `brief` → 작성 → `save_post`. 수정은 `get_post` → `update_post`. 발행 뒤 `mark_keyword`

## 절대 규칙

- 사진과 메모에 없는 사실(가격, 시간, 거리, 맛)을 지어내지 않는다. 빈 숫자는 확인 목록에 적는다
- 체험단 제공 문구를 넣는다 (표시광고법)
- 다른 가게 이름을 비교 대상으로 쓰지 않는다

## 관련 폴더

건강·생활정보 글(브랜드커넥트 링크 글)은 `../건강블로그/.claude/skills/naver-health-writer/SKILL.md`.
