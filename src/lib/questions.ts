import type { AppState } from "@/types/domain";

const QUESTION_BANK = [
  { category: "일상 · 친밀감", prompt: "최근 일주일 중 상대방 덕분에 가장 크게 웃었던 순간은 언제인가요?" },
  { category: "우리의 미래", prompt: "이번 계절이 끝나기 전에 둘이 꼭 함께 가보고 싶은 곳은 어디인가요?" },
  { category: "감사", prompt: "요즘 상대방에게 가장 고마웠던 사소한 행동 하나를 꼽아본다면?" },
  { category: "일상", prompt: "아무 일정도 없는 완벽한 주말 하루, 둘이 어떻게 보내고 싶나요?" },
  { category: "추억", prompt: "처음 만났을 때와 지금, 상대방에 대해 가장 달라진 인상은 무엇인가요?" },
  { category: "취향", prompt: "상대방과 함께 먹을 때 유독 더 맛있게 느껴지는 음식은?" },
  { category: "우리의 미래", prompt: "1년 뒤 오늘, 우리는 어떤 모습으로 함께 웃고 있을까요?" },
  { category: "마음", prompt: "힘들거나 지칠 때 상대방에게 가장 듣고 싶은 말 한마디는?" },
  { category: "여행", prompt: "둘만의 다음 여행 테마를 고른다면: 휴양지 힐링 vs 도시 미식 탐방?" },
  { category: "일상", prompt: "우리 둘만의 작은 루틴이나 습관 중 계속 이어가고 싶은 것은?" },
  { category: "추억", prompt: "함께 찍은 사진 중 가장 좋아하는 한 장은 언제, 어디서 찍은 사진인가요?" },
  { category: "마음", prompt: "상대방에게 아직 말하지 못한 고마운 일이 있다면 무엇인가요?" },
  { category: "취향", prompt: "상대방에게 꼭 추천하고 싶은 노래나 영화가 있다면?" },
  { category: "일상", prompt: "오늘 하루 중 상대방이 가장 생각났던 순간은 언제였나요?" },
  { category: "추억", prompt: "처음으로 '이 사람이 정말 좋다'고 느꼈던 순간은 언제였나요?" },
  { category: "우리의 미래", prompt: "올해가 가기 전에 함께 이루고 싶은 작은 목표 하나는?" },
  { category: "취향", prompt: "비 오는 날 둘이 함께 하고 싶은 일은 무엇인가요?" },
  { category: "마음", prompt: "상대방이 어떤 표현을 해 줄 때 가장 사랑받는다고 느끼나요?" },
  { category: "추억", prompt: "지금까지의 데이트 중 하루를 다시 살 수 있다면 언제로 가고 싶나요?" },
  { category: "일상", prompt: "요즘 나를 가장 신경 쓰이게 하는 일은 무엇인가요? 상대방이 어떻게 도와주면 좋을까요?" },
  { category: "여행", prompt: "시간과 돈이 충분하다면 둘이 한 달 동안 살아 보고 싶은 도시는?" },
  { category: "감사", prompt: "상대방 덕분에 내가 더 좋은 사람이 되었다고 느낀 점은?" },
  { category: "취향", prompt: "상대방에게 직접 만들어 주고 싶은 음식이 있다면?" },
  { category: "마음", prompt: "서운했지만 지금은 웃으며 말할 수 있는 일이 있다면?" },
  { category: "우리의 미래", prompt: "나이가 많이 들었을 때 둘이 함께 지키고 싶은 약속은 무엇인가요?" },
  { category: "일상", prompt: "상대방의 하루 중 몰래 구경해 보고 싶은 시간은 언제인가요?" },
  { category: "추억", prompt: "상대방에게 받은 선물이나 편지 중 가장 기억에 남는 것은?" },
  { category: "취향", prompt: "둘이 함께 새로 배워 보고 싶은 것이 있다면 무엇인가요?" },
  { category: "감사", prompt: "이번 주의 상대방에게 상을 준다면 어떤 이름의 상을 주고 싶나요?" },
  { category: "마음", prompt: "지금 이 순간 상대방에게 가장 해 주고 싶은 말은 무엇인가요?" },
];

/** 오늘의 질문이 아직 없으면, 최근에 나오지 않은 질문을 골라 맨 앞에 넣는다. */
export function withTodayQuestion(state: AppState, today: string): AppState {
  if (state.questions.some((q) => q.date === today)) return state;

  const recent = new Set(
    state.questions.slice(0, QUESTION_BANK.length - 1).map((q) => q.prompt)
  );
  const picked =
    QUESTION_BANK.find((q) => !recent.has(q.prompt)) ?? QUESTION_BANK[0];
  const order = Math.max(0, ...state.questions.map((q) => q.order)) + 1;

  return {
    ...state,
    questions: [
      { id: `q-${today}`, order, date: today, ...picked },
      ...state.questions,
    ],
  };
}
