# OUR DAYS (Eternal Love) — Together, Every Day.

> 커플 라이프 플랫폼 서비스 기획 및 기술 설계서(`eternal_love..docx`) 기반 구현 프로젝트

Between의 **친밀감·소통**, Google Calendar의 **일정·생활 관리**, Notion의 **아카이브·기록 구조**를 하나로 통합한 반응형 웹 + PWA 커플 라이프 플랫폼입니다.

## 주요 기능

| 메뉴 | 경로 | 구현 기능 |
| --- | --- | --- |
| **홈 대시보드** | `/` | 오늘의 날짜, 함께한 기간(`D+N`), 자동 계산 기념일 카운트다운, 오늘의 기분·한마디, 오늘의 질문, 다가오는 일정, 최근 추억 & 작년 오늘 시간 여행 |
| **우리 이야기** | `/story` | 오늘의 질문(두 사람 답변 시 상호 공개), 날짜별 기분 공유(공개 범위 분리), 감사 일기, 기념일 관리(100일·N주년 자동 계산), 커플 채팅(텍스트·스티커·사진) |
| **공동 캘린더** | `/calendar` | 월간·주간 보기, 개인·공동 일정 및 공개 범위 분리, 반복 규칙·사전 알림·일정 체크리스트, Google Calendar 연동 API 및 `.ics` 내보내기 |
| **추억 앨범** | `/memories` | 사진 타임라인(검색·감정 필터·사진 첨부), 시간 여행(작년 오늘·월별 요약·연간 앨범 내보내기), 영화·책 아카이브, 여행 기록 DB |
| **함께 가고 싶은 곳** | `/places` | 맛집·카페·여행지 제안 → 상대방 확인/승인 → 방문 완료 및 별점·후기 흐름, OpenStreetMap 인터랙티브 위치 지도 |
| **공동 생활** | `/living` | 공동 지출 기록·분담 비율·자동 정산 계산기, 함께 해야 할 일(담당자 지정), 고정 가능한 공동 메모 |
| **우리의 미래 & AI** | `/future` | 공동 버킷리스트(희망·계획 중·진행 중·완료, 진행률 슬라이더), 선택 동의 기반 AI 커플 어시스턴트(만날 시간·기념일 메시지·여행 일정·버킷리스트 분석·추억 요약) |
| **설정 & 보안** | `/settings` | 커플 초대 코드 관리, 개인 프로필·기본 공개 범위, 데이터 전체 내보내기(JSON), 샘플 초기화 및 연결 해제 절차 |

## 기술 스택

- **Frontend**: Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS
- **Backend / DB / Auth / Realtime**: Supabase (PostgreSQL + Row Level Security SQL 마이그레이션 포함)
- **Mobile**: PWA (`manifest.webmanifest`, `sw.js`)
- **Integrations**: Google Calendar API (`/api/calendar/google`), OpenAI API (`/api/ai/assistant`, 선택 동의 기반)

## 시작하기

### 1. 로컬 실행 (별도 API 키 없이 즉시 체험 가능)

```bash
pnpm install
pnpm run dev
```

브라우저에서 `http://localhost:3000`을 열면 샘플 커플 데이터로 모든 기능을 바로 사용해 볼 수 있습니다.  
사이드바 하단(또는 모바일 상단)의 **파트너 시점 전환** 버튼으로 민준 ↔ 서연 시점을 오가며 오늘의 질문 공개, 장소 제안 승인, 커플 채팅 등 양방향 인터랙션을 테스트할 수 있습니다.

### 2. Supabase 및 외부 API 연결 (선택)

1. `.env.example`을 `.env.local`로 복사하고 키 값을 채웁니다.
2. Supabase SQL Editor에서 아래 마이그레이션을 순서대로 실행합니다.
   - `supabase/migrations/0001_initial_schema.sql` (전체 테이블 + RLS 정책 + 초대 코드 연결 RPC)
   - `supabase/migrations/0002_seed_questions.sql` (오늘의 질문 시드 데이터)
