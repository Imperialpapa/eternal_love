import { t } from "@/lib/language";
import type { AppState, DailyQuestion } from "@/types/domain";

const ENGLISH_CATEGORIES: Record<string, string> = {
  "일상 · 친밀감": "Everyday · Closeness",
  "우리의 미래": "Our future",
  감사: "Gratitude",
  일상: "Everyday",
  추억: "Memories",
  취향: "Tastes",
  마음: "Feelings",
  여행: "Travel",
};

const QUESTION_BANK = [
  {
    category: "일상 · 친밀감",
    prompt: "최근 일주일 중 상대방 덕분에 가장 크게 웃었던 순간은 언제인가요?",
    en: "When in the past week did your partner make you laugh the most?",
  },
  {
    category: "우리의 미래",
    prompt: "이번 계절이 끝나기 전에 둘이 꼭 함께 가보고 싶은 곳은 어디인가요?",
    en: "Where do you most want to go together before this season ends?",
  },
  {
    category: "감사",
    prompt: "요즘 상대방에게 가장 고마웠던 사소한 행동 하나를 꼽아본다면?",
    en: "What small thing did your partner do lately that you're most grateful for?",
  },
  {
    category: "일상",
    prompt: "아무 일정도 없는 완벽한 주말 하루, 둘이 어떻게 보내고 싶나요?",
    en: "A perfect weekend day with no plans at all: how would you like to spend it together?",
  },
  {
    category: "추억",
    prompt:
      "처음 만났을 때와 지금, 상대방에 대해 가장 달라진 인상은 무엇인가요?",
    en: "How has your impression of your partner changed most since you first met?",
  },
  {
    category: "취향",
    prompt: "상대방과 함께 먹을 때 유독 더 맛있게 느껴지는 음식은?",
    en: "What food tastes better when you eat it together?",
  },
  {
    category: "우리의 미래",
    prompt: "1년 뒤 오늘, 우리는 어떤 모습으로 함께 웃고 있을까요?",
    en: "A year from today, what will the two of you be smiling about?",
  },
  {
    category: "마음",
    prompt: "힘들거나 지칠 때 상대방에게 가장 듣고 싶은 말 한마디는?",
    en: "When you're tired or having a hard time, what do you most want to hear from your partner?",
  },
  {
    category: "여행",
    prompt: "둘만의 다음 여행 테마를 고른다면: 휴양지 힐링 vs 도시 미식 탐방?",
    en: "Pick the theme for your next trip: a relaxing resort or a city food tour?",
  },
  {
    category: "일상",
    prompt: "우리 둘만의 작은 루틴이나 습관 중 계속 이어가고 싶은 것은?",
    en: "Which of your little routines or habits do you want to keep going?",
  },
  {
    category: "추억",
    prompt:
      "함께 찍은 사진 중 가장 좋아하는 한 장은 언제, 어디서 찍은 사진인가요?",
    en: "Which photo of the two of you is your favorite, and when and where was it taken?",
  },
  {
    category: "마음",
    prompt: "상대방에게 아직 말하지 못한 고마운 일이 있다면 무엇인가요?",
    en: "Is there something you're thankful for but haven't told your partner yet?",
  },
  {
    category: "취향",
    prompt: "상대방에게 꼭 추천하고 싶은 노래나 영화가 있다면?",
    en: "What song or movie would you recommend to your partner?",
  },
  {
    category: "일상",
    prompt: "오늘 하루 중 상대방이 가장 생각났던 순간은 언제였나요?",
    en: "When did you think of your partner the most today?",
  },
  {
    category: "추억",
    prompt: "처음으로 '이 사람이 정말 좋다'고 느꼈던 순간은 언제였나요?",
    en: "When did you first feel, “I really like this person”?",
  },
  {
    category: "우리의 미래",
    prompt: "올해가 가기 전에 함께 이루고 싶은 작은 목표 하나는?",
    en: "What small goal do you want to reach together before the year ends?",
  },
  {
    category: "취향",
    prompt: "비 오는 날 둘이 함께 하고 싶은 일은 무엇인가요?",
    en: "What would you like to do together on a rainy day?",
  },
  {
    category: "마음",
    prompt: "상대방이 어떤 표현을 해 줄 때 가장 사랑받는다고 느끼나요?",
    en: "What does your partner do that makes you feel most loved?",
  },
  {
    category: "추억",
    prompt: "지금까지의 데이트 중 하루를 다시 살 수 있다면 언제로 가고 싶나요?",
    en: "If you could relive one of your dates, which day would you go back to?",
  },
  {
    category: "일상",
    prompt:
      "요즘 나를 가장 신경 쓰이게 하는 일은 무엇인가요? 상대방이 어떻게 도와주면 좋을까요?",
    en: "What's on your mind most these days, and how could your partner help?",
  },
  {
    category: "여행",
    prompt: "시간과 돈이 충분하다면 둘이 한 달 동안 살아 보고 싶은 도시는?",
    en: "With enough time and money, which city would you two live in for a month?",
  },
  {
    category: "감사",
    prompt: "상대방 덕분에 내가 더 좋은 사람이 되었다고 느낀 점은?",
    en: "How has your partner made you a better person?",
  },
  {
    category: "취향",
    prompt: "상대방에게 직접 만들어 주고 싶은 음식이 있다면?",
    en: "What dish would you like to cook for your partner?",
  },
  {
    category: "마음",
    prompt: "서운했지만 지금은 웃으며 말할 수 있는 일이 있다면?",
    en: "What once hurt a little but makes you both laugh now?",
  },
  {
    category: "우리의 미래",
    prompt: "나이가 많이 들었을 때 둘이 함께 지키고 싶은 약속은 무엇인가요?",
    en: "What promise do you want to keep together when you're old?",
  },
  {
    category: "일상",
    prompt: "상대방의 하루 중 몰래 구경해 보고 싶은 시간은 언제인가요?",
    en: "Which part of your partner's day would you love to peek at?",
  },
  {
    category: "추억",
    prompt: "상대방에게 받은 선물이나 편지 중 가장 기억에 남는 것은?",
    en: "Which gift or letter from your partner do you remember most?",
  },
  {
    category: "취향",
    prompt: "둘이 함께 새로 배워 보고 싶은 것이 있다면 무엇인가요?",
    en: "What new thing would you like to learn together?",
  },
  {
    category: "감사",
    prompt: "이번 주의 상대방에게 상을 준다면 어떤 이름의 상을 주고 싶나요?",
    en: "If you gave your partner an award this week, what would it be called?",
  },
  {
    category: "마음",
    prompt: "지금 이 순간 상대방에게 가장 해 주고 싶은 말은 무엇인가요?",
    en: "What do you most want to say to your partner right now?",
  },
];

/** 질문은 한국어로 저장하고, 볼 때 지금 언어로 바꾼다. 목록에 없는 질문은 그대로 보여 준다. */
export function describeQuestion({ category, prompt }: DailyQuestion): {
  category: string;
  prompt: string;
} {
  const known = QUESTION_BANK.find((q) => q.prompt === prompt);
  return {
    category: t(category, ENGLISH_CATEGORIES[category] ?? category),
    prompt: t(prompt, known?.en ?? prompt),
  };
}

const dayNumber = (date: string) => Date.parse(date) / 86_400_000;

/**
 * 오늘의 질문이 아직 없으면 넣는다.
 * 인터넷 없이 따로 열어 본 두 휴대폰에도 같은 질문이 나오도록 날짜로 고른다.
 */
export function withTodayQuestion(state: AppState, today: string): AppState {
  if (state.questions.some((q) => q.date === today)) return state;

  const day = dayNumber(today);
  const count = QUESTION_BANK.length;
  // 날짜로 고르기 전에 나왔던 질문이 한 바퀴 안에 다시 나오지 않게 한다.
  const recent = new Set(
    state.questions
      .filter((q) => Math.abs(dayNumber(q.date) - day) < count)
      .map((q) => q.prompt)
  );
  const inOrder = QUESTION_BANK.map((_, i) => QUESTION_BANK[(day + i) % count]);
  const { category, prompt } =
    inOrder.find((q) => !recent.has(q.prompt)) ?? inOrder[0];
  const order = Math.max(0, ...state.questions.map((q) => q.order)) + 1;

  const question = { id: `q-${today}`, order, category, prompt, date: today };
  return {
    ...state,
    // 상대방이 시차가 있는 곳에서 내일의 질문을 먼저 열었을 수도 있다.
    questions: [question, ...state.questions].sort((a, b) =>
      b.date.localeCompare(a.date)
    ),
  };
}

export function getTodayQuestion(
  state: AppState,
  today: string
): DailyQuestion | undefined {
  return state.questions.find((q) => q.date === today);
}
