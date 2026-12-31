import { addDays, format, subDays, subMonths, subYears } from "date-fns";
import { t } from "@/lib/language";
import type { AppState } from "@/types/domain";

const SAMPLE_COUPLE_ID = "couple-our-days-01";

/** 샘플로 둘러보기 시작한 공간인지 */
export const isSampleSpace = (state: AppState) =>
  state.couple.id === SAMPLE_COUPLE_ID;

/**
 * 로컬 SVG 아트워크 데이터 URL 생성 (오프라인/데모에서도 깨지지 않는 감성 사진 카드)
 */
function makePhotoSvg(
  title: string,
  subtitle: string,
  c1: string,
  c2: string,
  accent: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${c1}" />
        <stop offset="100%" stop-color="${c2}" />
      </linearGradient>
    </defs>
    <rect width="800" height="560" fill="url(#g)" />
    <circle cx="650" cy="120" r="140" fill="${accent}" opacity="0.22" />
    <circle cx="150" cy="460" r="180" fill="#ffffff" opacity="0.18" />
    <rect x="44" y="388" width="712" height="128" rx="24" fill="#1F1B18" opacity="0.34" />
    <text x="76" y="446" fill="#FFFFFF" font-family="sans-serif" font-size="32" font-weight="700">${title}</text>
    <text x="76" y="488" fill="#FAF5EE" font-family="sans-serif" font-size="20" opacity="0.92">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createInitialSeedState(): AppState {
  const now = new Date();
  const today = format(now, "yyyy-MM-dd");
  const yesterday = format(subDays(now, 1), "yyyy-MM-dd");
  const twoDaysAgo = format(subDays(now, 2), "yyyy-MM-dd");
  const lastMonth = format(subMonths(now, 1), "yyyy-MM-dd");
  const lastYearToday = format(subYears(now, 1), "yyyy-MM-dd");
  const coupleStart = format(subDays(now, 472), "yyyy-MM-dd"); // D+473 (500일까지 D-27!)

  const USER_A = "user-minjun";
  const USER_B = "user-seoyeon";

  return {
    currentUserId: USER_A,
    users: [
      {
        id: USER_A,
        email: "minjun@ourdays.app",
        displayName: t("김민준", "Minjun Kim"),
        nickname: t("민준", "Minjun"),
        avatarEmoji: "🐻",
        avatarBg: "#FDE8E8",
        birthday: "1996-05-14",
        bio: t(
          "사진 찍는 걸 좋아하고 서연이랑 맛집 찾는 게 제일 즐거워요.",
          "I love taking photos, and hunting for good food with Seoyeon most of all."
        ),
        defaultVisibility: "shared",
        aiConsent: {
          schedule: true,
          memories: true,
          emotions: false,
        },
      },
      {
        id: USER_B,
        email: "seoyeon@ourdays.app",
        displayName: t("이서연", "Seoyeon Lee"),
        nickname: t("서연", "Seoyeon"),
        avatarEmoji: "🐰",
        avatarBg: "#E8F0E9",
        birthday: "1997-11-22",
        bio: t(
          "따뜻한 라떼와 함께하는 주말 산책을 사랑하는 기록가.",
          "A diary keeper who loves warm lattes and weekend walks."
        ),
        defaultVisibility: "shared",
        aiConsent: {
          schedule: true,
          memories: true,
          emotions: false,
        },
      },
    ],
    couple: {
      id: SAMPLE_COUPLE_ID,
      coupleName: t("민준 ♥ 서연의 OUR DAYS", "Minjun ♥ Seoyeon's OUR DAYS"),
      startedAt: coupleStart,
      inviteCode: "OUR-LOVE26",
      status: "active",
      theme: "warm-rose",
      googleCalendarSync: false,
    },
    questions: [
      {
        id: "q-today",
        order: 142,
        category: "일상 · 친밀감",
        prompt: "최근 일주일 중 상대방 덕분에 가장 크게 웃었던 순간은 언제인가요?",
        date: today,
      },
      {
        id: "q-yesterday",
        order: 141,
        category: "우리의 미래",
        prompt: "이번 계절이 끝나기 전에 둘이 꼭 함께 가보고 싶은 곳은 어디인가요?",
        date: yesterday,
      },
      {
        id: "q-prev",
        order: 140,
        category: "감사",
        prompt: "요즘 상대방에게 가장 고마웠던 사소한 행동 하나를 꼽아본다면?",
        date: twoDaysAgo,
      },
    ],
    answers: [
      // 오늘의 질문: 서연은 이미 답변 완료, 민준이 답변하면 서로 공개되는 체험!
      {
        id: "ans-today-b",
        questionId: "q-today",
        userId: USER_B,
        content: t(
          "어제 비 갑자기 왔을 때 편의점 우산 두 개 사 오더니 내 쪽으로만 기울여서 자기 어깨 다 젖은 모습 보고 너무 귀여워서 빵 터졌어 ㅎㅎ",
          "Yesterday when it suddenly rained: you bought two umbrellas, then held yours over me until your own shoulder was soaked. So cute I burst out laughing, haha"
        ),
        createdAt: `${today}T09:20:00`,
      },
      // 어제의 질문: 둘 다 완료되어 공개된 상태
      {
        id: "ans-yest-a",
        questionId: "q-yesterday",
        userId: USER_A,
        content: t(
          "강릉 안목해변 가서 새벽 바다 보면서 따뜻한 커피 마시고 싶어! 사진도 필름 카메라로 잔뜩 남기자.",
          "Anmok Beach in Gangneung! I want hot coffee by the sea at dawn. Let's take lots of photos with the film camera, too."
        ),
        createdAt: `${yesterday}T21:10:00`,
      },
      {
        id: "ans-yest-b",
        questionId: "q-yesterday",
        userId: USER_B,
        content: t(
          "남산 둘레길 천천히 걸은 다음에 해방촌 루프탑 카페에서 노을 보고 싶어. 같이 손잡고 걷는 것만으로도 힐링일 듯!",
          "A slow walk around Namsan, then the sunset from a rooftop cafe in Haebangchon. Just walking hand in hand would be enough for me!"
        ),
        createdAt: `${yesterday}T21:35:00`,
      },
      // 이틀 전 질문: 둘 다 완료
      {
        id: "ans-prev-a",
        questionId: "q-prev",
        userId: USER_A,
        content: t(
          "야근하고 늦게 들어갔을 때 미리 따뜻한 차 내려놓고 기다려 준 거 진짜 감동이었어.",
          "When I came home late from work and you were waiting with hot tea. That really moved me."
        ),
        createdAt: `${twoDaysAgo}T22:00:00`,
      },
      {
        id: "ans-prev-b",
        questionId: "q-prev",
        userId: USER_B,
        content: t(
          "내가 좋아하는 딸기 디저트 지나가다 보였다고 말도 안 했는데 사다 준 센스!",
          "You saw my favorite strawberry dessert on your way and brought it home without me saying a word!"
        ),
        createdAt: `${twoDaysAgo}T22:15:00`,
      },
    ],
    moods: [
      {
        id: "mood-today-b",
        userId: USER_B,
        date: today,
        mood: "excited",
        shortMessage: t(
          "오늘 저녁 데이트 벌써 기대돼! 퇴근하고 바로 보자 💕",
          "Already looking forward to our date tonight! See you right after work 💕"
        ),
        visibility: "shared",
        createdAt: `${today}T09:05:00`,
      },
      {
        id: "mood-today-a",
        userId: USER_A,
        date: today,
        mood: "happy",
        shortMessage: t(
          "아침에 서연이 메시지 보고 기분 최고! 오늘도 화이팅 ☕",
          "Seoyeon's message made my morning! Let's have a great day ☕"
        ),
        visibility: "shared",
        createdAt: `${today}T09:18:00`,
      },
      {
        id: "mood-yest-a",
        userId: USER_A,
        date: yesterday,
        mood: "tired",
        shortMessage: t(
          "조금 피곤하지만 서연이 목소리 들으면 바로 충전됨",
          "A bit tired, but hearing Seoyeon's voice recharges me"
        ),
        visibility: "shared",
        createdAt: `${yesterday}T19:40:00`,
      },
      {
        id: "mood-yest-b",
        userId: USER_B,
        date: yesterday,
        mood: "grateful",
        shortMessage: t(
          "우산 챙겨줘서 진짜 고마웠어 ☔",
          "Thank you so much for the umbrella ☔"
        ),
        visibility: "shared",
        createdAt: `${yesterday}T20:10:00`,
      },
    ],
    gratitudes: [
      {
        id: "grat-1",
        authorId: USER_B,
        date: today,
        content: t(
          "바쁜 와중에도 내가 좋아하는 전시회 예매 먼저 알아봐 줘서 너무 고마워.",
          "Thank you for looking up tickets for the exhibition I like, even when you were busy."
        ),
        likedByPartner: true,
        createdAt: `${today}T10:12:00`,
      },
      {
        id: "grat-2",
        authorId: USER_A,
        date: yesterday,
        content: t(
          "항상 내 얘기를 진심으로 끝까지 들어주고 응원해 줘서 힘이 나.",
          "You always listen to me to the end and cheer me on. It gives me strength."
        ),
        likedByPartner: true,
        createdAt: `${yesterday}T23:05:00`,
      },
    ],
    anniversaries: [
      {
        id: "anniv-start",
        title: t("우리가 처음 만난 날", "The day we met"),
        date: coupleStart,
        isRecurringYearly: true,
        note: t(
          "성수동 작은 서점 앞에서 첫 인사",
          "First hello in front of a little bookshop in Seongsu"
        ),
      },
      {
        id: "anniv-bday-a",
        title: t("민준 생일 🎂", "Minjun's birthday 🎂"),
        date: "1996-05-14",
        isRecurringYearly: true,
        note: t("민준이 태어난 소중한 날", "The precious day Minjun was born"),
      },
      {
        id: "anniv-bday-b",
        title: t("서연 생일 🎀", "Seoyeon's birthday 🎀"),
        date: "1997-11-22",
        isRecurringYearly: true,
        note: t(
          "서연이 생일 파티 & 깜짝 편지",
          "Seoyeon's party & a surprise letter"
        ),
      },
    ],
    messages: [
      {
        id: "msg-1",
        senderId: USER_B,
        type: "text",
        content: t(
          "민준아 오늘 점심 맛있게 먹었어?",
          "Minjun, did you have a good lunch?"
        ),
        isRead: true,
        createdAt: `${today}T12:15:00`,
      },
      {
        id: "msg-2",
        senderId: USER_A,
        type: "text",
        content: t(
          "응! 김치찌개 든든하게 먹었어. 서연이는 커피 마셨어?",
          "Yes! A hearty kimchi stew. Did you get your coffee?"
        ),
        isRead: true,
        createdAt: `${today}T12:18:00`,
      },
      {
        id: "msg-3",
        senderId: USER_B,
        type: "sticker",
        content: t("🥰 보고 싶어!", "🥰 I miss you!"),
        isRead: true,
        createdAt: `${today}T12:20:00`,
      },
      {
        id: "msg-4",
        senderId: USER_B,
        type: "text",
        content: t(
          "오늘의 질문 나 먼저 답변했어! 민준이도 얼른 써줘 궁금해 👀",
          "I answered today's question first! Hurry up and write yours, I'm curious 👀"
        ),
        isRead: false,
        createdAt: `${today}T12:22:00`,
      },
    ],
    events: [
      {
        id: "ev-1",
        ownerId: USER_A,
        title: t(
          "성수동 이탈리안 디너 & 야경 산책",
          "Italian dinner in Seongsu & night walk"
        ),
        description: t(
          "오랜만에 분위기 좋은 곳에서 와인 한 잔하며 500일 여행 계획 세우기",
          "A glass of wine somewhere nice while we plan our 500-day trip"
        ),
        category: "date",
        scope: "shared",
        visibility: "shared",
        startDate: today,
        startTime: "19:00",
        endDate: today,
        endTime: "22:00",
        allDay: false,
        location: t(
          "서울 성동구 연무장길 42",
          "42 Yeonmujang-gil, Seongdong-gu, Seoul"
        ),
        recurrence: "none",
        reminderMinutes: 60,
        checklist: [
          {
            id: "chk-1",
            text: t("캐치테이블 예약 확인", "Check the restaurant booking"),
            done: true,
          },
          {
            id: "chk-2",
            text: t("필름 카메라 챙기기", "Bring the film camera"),
            done: false,
          },
        ],
        source: "ourdays",
      },
      {
        id: "ev-2",
        ownerId: USER_B,
        title: t("주말 강릉 1박 2일 힐링 여행", "Weekend getaway to Gangneung"),
        description: t(
          "안목해변 커피거리 + 초당 순두부 젤라또 + 바다 열차",
          "Anmok coffee street + tofu gelato in Chodang + the sea train"
        ),
        category: "travel",
        scope: "shared",
        visibility: "shared",
        startDate: format(addDays(now, 4), "yyyy-MM-dd"),
        startTime: "09:00",
        endDate: format(addDays(now, 5), "yyyy-MM-dd"),
        endTime: "20:00",
        allDay: true,
        location: t("강원 강릉시 안목해변", "Anmok Beach, Gangneung"),
        recurrence: "none",
        reminderMinutes: 1440,
        checklist: [
          {
            id: "chk-3",
            text: t("KTX 왕복 예매", "Book KTX tickets both ways"),
            done: true,
          },
          {
            id: "chk-4",
            text: t(
              "오션뷰 숙소 체크인 안내 확인",
              "Check the check-in guide for the ocean-view stay"
            ),
            done: true,
          },
          {
            id: "chk-5",
            text: t(
              "보조배터리 & 삼각대 챙기기",
              "Bring the power bank & tripod"
            ),
            done: false,
          },
        ],
        source: "ourdays",
      },
      {
        id: "ev-3",
        ownerId: USER_A,
        title: t(
          "팀 분기 리뷰 미팅 (Google Calendar)",
          "Quarterly team review (Google Calendar)"
        ),
        description: t(
          "외부 Google Calendar에서 동기화된 개인 업무 일정",
          "Personal work event from Google Calendar"
        ),
        category: "personal",
        scope: "personal",
        visibility: "shared",
        startDate: format(addDays(now, 1), "yyyy-MM-dd"),
        startTime: "14:00",
        endDate: format(addDays(now, 1), "yyyy-MM-dd"),
        endTime: "16:00",
        allDay: false,
        location: t("본사 회의실 B", "Head office, meeting room B"),
        recurrence: "none",
        reminderMinutes: 30,
        checklist: [],
        source: "google",
      },
      {
        id: "ev-4",
        ownerId: USER_B,
        title: t("필라테스 레슨", "Pilates class"),
        description: t(
          "매주 수요일 저녁 개인 운동",
          "Workout every Wednesday evening"
        ),
        category: "personal",
        scope: "personal",
        visibility: "shared",
        startDate: format(addDays(now, 2), "yyyy-MM-dd"),
        startTime: "19:30",
        endDate: format(addDays(now, 2), "yyyy-MM-dd"),
        endTime: "20:30",
        allDay: false,
        location: t("강남역 스튜디오", "Studio near Gangnam Station"),
        recurrence: "weekly",
        reminderMinutes: 30,
        checklist: [],
        source: "ourdays",
      },
      {
        id: "ev-5",
        ownerId: USER_A,
        title: t("서연이 가족 저녁 식사", "Dinner with Seoyeon's family"),
        description: t(
          "부모님 선물 과일 바구니 미리 준비하기",
          "Get a fruit basket for her parents in advance"
        ),
        category: "family",
        scope: "shared",
        visibility: "shared",
        startDate: format(addDays(now, 9), "yyyy-MM-dd"),
        startTime: "18:00",
        endDate: format(addDays(now, 9), "yyyy-MM-dd"),
        endTime: "21:00",
        allDay: false,
        location: t("분당 정자동 한정식", "Korean restaurant in Bundang"),
        recurrence: "none",
        reminderMinutes: 120,
        checklist: [
          {
            id: "chk-6",
            text: t("과일 바구니 픽업", "Pick up the fruit basket"),
            done: false,
          },
        ],
        source: "ourdays",
      },
    ],
    memories: [
      {
        id: "mem-1",
        authorId: USER_B,
        title: t("노을빛이 물든 한강 피크닉", "Sunset picnic by the Han River"),
        content: t(
          "돗자리 펴고 치킨 먹으면서 해 지는 걸 한참 바라봤던 날. 선선한 바람과 잔잔한 음악 덕분에 시간이 멈춘 것 같았어.",
          "We spread out a mat, ate fried chicken and watched the sun go down. With the cool breeze and quiet music, time seemed to stop."
        ),
        date: twoDaysAgo,
        emotion: "happy",
        locationName: t("반포 한강공원", "Banpo Hangang Park"),
        tags: [t("피크닉", "picnic"), t("노을", "sunset"), t("데이트", "date")],
        visibility: "shared",
        photos: [
          makePhotoSvg(
            t("반포 한강 노을 피크닉", "Sunset picnic, Han River"),
            "Sunset Picnic · Together",
            "#F8B4A0",
            "#D4425C",
            "#FFE4E6"
          ),
        ],
        createdAt: `${twoDaysAgo}T21:30:00`,
      },
      {
        id: "mem-2",
        authorId: USER_A,
        title: t(
          "비 오는 날의 북촌 한옥 카페",
          "A hanok cafe in Bukchon on a rainy day"
        ),
        content: t(
          "처마 끝에서 떨어지는 빗소리를 들으며 말차 라떼를 나눠 마셨다. 서로 찍어준 폴라로이드 사진이 제일 마음에 들어.",
          "We shared a matcha latte and listened to the rain falling from the eaves. The Polaroids we took of each other are my favorites."
        ),
        date: lastMonth,
        emotion: "calm",
        locationName: t("서울 종로구 북촌", "Bukchon, Seoul"),
        tags: [
          t("카페", "cafe"),
          t("비오는날", "rainy day"),
          t("폴라로이드", "polaroid"),
        ],
        visibility: "shared",
        photos: [
          makePhotoSvg(
            t("북촌 한옥 빗소리 카페", "Rainy hanok cafe, Bukchon"),
            "Rainy Afternoon · Bukchon",
            "#8AA88F",
            "#4E6E54",
            "#E4ECE5"
          ),
        ],
        createdAt: `${lastMonth}T17:45:00`,
      },
      {
        id: "mem-3",
        authorId: USER_A,
        title: t(
          "작년 오늘, 우리의 첫 제주 바다",
          "A year ago today: our first Jeju sea"
        ),
        content: t(
          "협재 해수욕장 에메랄드빛 바다 앞에서 찍은 사진! 처음 같이 떠난 여행이라 모든 순간이 서툴지만 특별하게 기억된다.",
          "Taken by the emerald sea at Hyeopjae Beach! It was our first trip together, so every clumsy moment feels special."
        ),
        date: lastYearToday,
        emotion: "excited",
        locationName: t("제주 협재 해수욕장", "Hyeopjae Beach, Jeju"),
        tags: [
          t("제주여행", "jeju trip"),
          t("바다", "sea"),
          t("작년오늘", "a year ago"),
        ],
        visibility: "shared",
        photos: [
          makePhotoSvg(
            t("제주 협재 에메랄드 바다", "Emerald sea, Jeju"),
            "On This Day Last Year · Jeju",
            "#6BB6C9",
            "#3B7A9E",
            "#FFF5E4"
          ),
        ],
        createdAt: `${lastYearToday}T18:20:00`,
      },
    ],
    cultureLogs: [
      {
        id: "cul-1",
        kind: "movie",
        title: t("어바웃 타임 (About Time)", "About Time"),
        creator: t("리처드 커티스", "Richard Curtis"),
        date: twoDaysAgo,
        rating: 5,
        review: t(
          "평범한 매일매일을 소중히 살아가자는 메시지가 우리 서비스 슬로건이랑 똑같아서 여운이 길었어.",
          "Its message, to treasure ordinary days, is just like our motto. It stayed with me for a long time."
        ),
      },
      {
        id: "cul-2",
        kind: "book",
        title: t("불편한 편의점", "The Second Chance Convenience Store"),
        creator: t("김호연", "Kim Ho-yeon"),
        date: lastMonth,
        rating: 4,
        review: t(
          "주말에 카페에서 각자 읽고 서로 좋았던 구절 공유했는데 마음이 따뜻해졌다.",
          "We read it at a cafe over the weekend and shared our favorite lines. Such a heartwarming book."
        ),
      },
      {
        id: "cul-3",
        kind: "trip",
        title: t(
          "제주 서쪽 2박 3일 감성 로드트립",
          "Three-day road trip on Jeju's west coast"
        ),
        creator: t("애월 · 협재 · 한림", "Aewol · Hyeopjae · Hallim"),
        date: lastYearToday,
        rating: 5,
        review: t(
          "해안도로 드라이브와 오션뷰 흑돼지까지 완벽했던 첫 여행!",
          "A coastal drive, black pork with an ocean view... a perfect first trip!"
        ),
        budget: 680000,
      },
    ],
    places: [
      {
        id: "plc-1",
        proposedBy: USER_B,
        name: t(
          "해방촌 오랑오랑 루프탑 카페",
          "Orang Orang rooftop cafe, Haebangchon"
        ),
        category: "cafe",
        address: t(
          "서울 용산구 소월로20길 26-14",
          "26-14 Sowol-ro 20-gil, Yongsan-gu, Seoul"
        ),
        lat: 37.5432,
        lng: 126.9854,
        status: "proposed",
        memo: t(
          "남산 타워가 한눈에 보이는 노을 맛집이래! 다음 주에 같이 갈래?",
          "They say you can see Namsan Tower and a great sunset! Shall we go next week?"
        ),
        createdAt: `${today}T10:00:00`,
      },
      {
        id: "plc-2",
        proposedBy: USER_A,
        approvedBy: USER_B,
        name: t("강릉 테라로사 커피공장", "Terarosa Coffee Factory, Gangneung"),
        category: "travel",
        address: t(
          "강원 강릉시 구정면 현천길 7",
          "7 Hyeoncheon-gil, Gujeong-myeon, Gangneung"
        ),
        lat: 37.6961,
        lng: 128.8926,
        status: "wishlist",
        memo: t(
          "이번 강릉 여행 첫 코스로 확정!",
          "Our first stop in Gangneung, decided!"
        ),
        createdAt: `${yesterday}T15:30:00`,
      },
      {
        id: "plc-3",
        proposedBy: USER_A,
        approvedBy: USER_B,
        name: t("성수 우디집 파스타", "Woody House Pasta, Seongsu"),
        category: "restaurant",
        address: t(
          "서울 성동구 서울숲2길 18",
          "18 Seoulsup 2-gil, Seongdong-gu, Seoul"
        ),
        lat: 37.5471,
        lng: 127.0439,
        status: "visited",
        rating: 5,
        review: t(
          "트러플 크림 뇨끼가 인생 메뉴! 직원분도 친절해서 재방문 의사 100%",
          "Best truffle cream gnocchi of my life! Kind staff, too. We'll be back for sure."
        ),
        visitedAt: lastMonth,
        createdAt: `${lastMonth}T12:00:00`,
      },
      {
        id: "plc-4",
        proposedBy: USER_B,
        approvedBy: USER_A,
        name: t(
          "경주 황리단길 한옥 스테이",
          "Hanok stay on Hwangnidan-gil, Gyeongju"
        ),
        category: "travel",
        address: t("경북 경주시 포석로 1080", "1080 Poseok-ro, Gyeongju"),
        lat: 35.8375,
        lng: 129.2096,
        status: "wishlist",
        memo: t(
          "가을 단풍 시즌에 한복 입고 산책하기",
          "A walk in hanbok when the autumn leaves turn"
        ),
        createdAt: `${twoDaysAgo}T14:00:00`,
      },
    ],
    expenses: [
      {
        id: "exp-1",
        payerId: USER_A,
        title: t("강릉 여행 오션뷰 숙소 예약", "Ocean-view stay in Gangneung"),
        category: "travel",
        amount: 220000,
        date: twoDaysAgo,
        splitRatio: 0.5,
        isSettled: false,
        memo: t("조식 포함 1박", "One night with breakfast"),
      },
      {
        id: "exp-2",
        payerId: USER_B,
        title: t("KTX 강릉 왕복 기차표", "KTX tickets to Gangneung and back"),
        category: "travel",
        amount: 112000,
        date: yesterday,
        splitRatio: 0.5,
        isSettled: false,
        memo: t("서울역 ↔ 강릉역 2인", "Seoul ↔ Gangneung for two"),
      },
      {
        id: "exp-3",
        payerId: USER_A,
        title: t(
          "반포 한강 피크닉 치킨 & 음료",
          "Chicken & drinks for the picnic"
        ),
        category: "food",
        amount: 42000,
        date: twoDaysAgo,
        splitRatio: 0.5,
        isSettled: true,
        memo: t("정산 완료", "Settled"),
      },
    ],
    todos: [
      {
        id: "todo-1",
        title: t(
          "강릉 여행 숙소 바비큐 옵션 문의하기",
          "Ask the Gangneung stay about a barbecue"
        ),
        assigneeId: USER_A,
        dueDate: format(addDays(now, 2), "yyyy-MM-dd"),
        isCompleted: false,
        createdAt: `${yesterday}T11:00:00`,
      },
      {
        id: "todo-2",
        title: t(
          "500일 기념 포토북에 넣을 사진 30장 고르기",
          "Pick 30 photos for our 500-day photo book"
        ),
        assigneeId: "both",
        dueDate: format(addDays(now, 10), "yyyy-MM-dd"),
        isCompleted: false,
        createdAt: `${today}T08:40:00`,
      },
      {
        id: "todo-3",
        title: t(
          "커플 통장 이달 자동이체 확인",
          "Check this month's transfer to our joint account"
        ),
        assigneeId: USER_B,
        dueDate: today,
        isCompleted: true,
        createdAt: `${twoDaysAgo}T09:00:00`,
      },
    ],
    notes: [
      {
        id: "note-1",
        authorId: USER_B,
        title: t("강릉 여행 준비물 체크리스트", "Packing list for Gangneung"),
        content: t(
          "- 필름 카메라 + 필름 2롤\n- 편한 운동화 & 바람막이\n- 선글라스, 보조배터리\n- 안목해변 텀블러 챙기기",
          "- Film camera + 2 rolls of film\n- Comfy sneakers & windbreaker\n- Sunglasses, power bank\n- Tumblers for the beach"
        ),
        pinned: true,
        updatedAt: `${yesterday}T21:00:00`,
      },
      {
        id: "note-2",
        authorId: USER_A,
        title: t(
          "우리 둘만의 데이트 규칙 & 취향 메모",
          "Our date rules & favorites"
        ),
        content: t(
          "서연이: 아메리카노보단 오트 라떼, 민초 호, 매운 음식 중급\n민준이: 고수 불호, 바다뷰 선호, 아침형 인간",
          "Seoyeon: oat latte over americano, loves mint chocolate, medium spicy\nMinjun: no cilantro, loves sea views, a morning person"
        ),
        pinned: false,
        updatedAt: `${lastMonth}T14:20:00`,
      },
    ],
    bucketLists: [
      {
        id: "bkt-1",
        title: t(
          "함께 홋카이도 설경 기차 여행 떠나기",
          "Take a train through snowy Hokkaido"
        ),
        description: t(
          "겨울 삿포로 눈축제 보고 오타루 운하에서 사진 남기기",
          "See the Sapporo Snow Festival and take photos by the Otaru Canal"
        ),
        category: "travel",
        status: "planning",
        progress: 45,
        targetDate: format(addDays(now, 120), "yyyy-MM-dd"),
        assigneeId: "both",
      },
      {
        id: "bkt-2",
        title: t(
          "커플 여행 통장 300만 원 모으기",
          "Save ₩3,000,000 for travel"
        ),
        description: t(
          "매달 각자 15만 원씩 자동이체로 미래 여행 자금 마련",
          "₩150,000 each, every month, for future trips"
        ),
        category: "finance",
        status: "in_progress",
        progress: 72,
        targetDate: format(addDays(now, 90), "yyyy-MM-dd"),
        assigneeId: "both",
      },
      {
        id: "bkt-3",
        title: t(
          "함께 도자기 원데이 클래스로 커플 머그컵 만들기",
          "Make matching mugs in a pottery class"
        ),
        description: t(
          "서로에게 선물할 머그컵 직접 빚고 이니셜 새기기",
          "Shape a mug for each other and carve our initials"
        ),
        category: "hobby",
        status: "wish",
        progress: 10,
        targetDate: format(addDays(now, 45), "yyyy-MM-dd"),
        assigneeId: USER_B,
      },
      {
        id: "bkt-4",
        title: t(
          "제주 해안도로 2박 3일 드라이브 완주",
          "Drive Jeju's coast road in three days"
        ),
        description: t(
          "협재부터 성산까지 둘만의 플레이리스트 틀고 달리기",
          "From Hyeopjae to Seongsan with our own playlist"
        ),
        category: "travel",
        status: "completed",
        progress: 100,
        targetDate: lastYearToday,
        assigneeId: "both",
        linkedMemoryId: "mem-3",
      },
    ],
    notifications: [
      {
        id: "noti-1",
        recipientId: USER_A,
        type: "question",
        title: t(
          "서연님이 오늘의 질문에 답변했어요",
          "Seoyeon answered today's question"
        ),
        body: t(
          "민준님도 답변을 남기면 서로의 답변이 바로 공개됩니다.",
          "Answer it too, and you'll see each other's answers right away."
        ),
        targetUrl: "/story",
        isRead: false,
        createdAt: `${today}T09:20:00`,
      },
      {
        id: "noti-2",
        recipientId: USER_A,
        type: "place",
        title: t(
          "새로운 데이트 장소가 제안되었어요",
          "A new place was suggested"
        ),
        body: t(
          "서연님이 '해방촌 오랑오랑 루프탑 카페'를 제안했어요. 확인해 보세요!",
          "Seoyeon suggested “Orang Orang rooftop cafe, Haebangchon”. Take a look!"
        ),
        targetUrl: "/places",
        isRead: false,
        createdAt: `${today}T10:00:00`,
      },
      {
        id: "noti-3",
        recipientId: USER_A,
        type: "anniversary",
        title: t(
          "함께한 지 500일이 다가오고 있어요",
          "Your 500th day together is coming up"
        ),
        body: t(
          "특별한 날을 위한 기념일 일정이나 메시지를 미리 준비해 보세요.",
          "Plan something or write a message for the special day."
        ),
        targetUrl: "/future",
        isRead: true,
        createdAt: `${yesterday}T09:00:00`,
      },
    ],
  };
}
