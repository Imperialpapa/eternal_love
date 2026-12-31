import { addDays, format, subDays } from "date-fns";
import { formatShortDate } from "@/lib/utils";

export interface AssistantRequest {
  action:
    | "free_time"
    | "anniversary_message"
    | "trip_plan"
    | "bucket_analysis"
    | "monthly_summary";
  coupleName: string;
  startedAt: string;
  consent: {
    schedule: boolean;
    memories: boolean;
    emotions: boolean;
  };
  events: {
    title: string;
    startDate: string;
    startTime: string;
    endTime: string;
    scope: string;
  }[];
  memories: {
    title: string;
    date: string;
    locationName: string;
    tags: string[];
  }[];
  moods: { date: string; mood: string }[];
  bucketLists: {
    title: string;
    category: string;
    status: string;
    progress: number;
    targetDate: string;
  }[];
  places: { name: string; category: string; status: string }[];
}

export interface AssistantResult {
  title: string;
  content: string;
  mode: string;
}

const TITLES: Record<AssistantRequest["action"], string> = {
  free_time: "만날 수 있는 시간 & 맞춤 데이트 제안",
  anniversary_message: "공동 추억 기반 기념일 메시지 초안",
  trip_plan: "두 사람만을 위한 여행 일정 초안",
  bucket_analysis: "공동 버킷리스트 달성 현황 분석",
  monthly_summary: "지난 한 달의 추억 요약",
};

export function getAssistantTitle(action: AssistantRequest["action"]): string {
  return TITLES[action] ?? "커플 어시스턴트 제안";
}

/** 등록된 일정이 없는 가장 가까운 해당 요일 (0=일요일) */
function nextFreeDay(weekday: number, busyDates: Set<string>): string | null {
  for (let ahead = 1; ahead <= 28; ahead++) {
    const date = addDays(new Date(), ahead);
    const dateStr = format(date, "yyyy-MM-dd");
    if (date.getDay() === weekday && !busyDates.has(dateStr)) return dateStr;
  }
  return null;
}

function buildContent(req: AssistantRequest): string {
  const { action, coupleName, consent, events, memories, bucketLists, places } =
    req;

  if (action === "free_time") {
    const busyList = !consent.schedule
      ? "• 일정 분석에 동의하지 않아 등록된 일정은 반영하지 않았어요."
      : events.length === 0
        ? "• 등록된 일정이 없어요."
        : events
            .slice(0, 4)
            .map((e) => `• ${e.startDate} ${e.startTime} — ${e.title}`)
            .join("\n");
    const busyDates = new Set(events.map((e) => e.startDate));
    const saturday = nextFreeDay(6, busyDates);
    const wednesday = nextFreeDay(3, busyDates);
    const slots = [
      saturday &&
        `• ${formatShortDate(saturday)} 오후 4:30 ~ 9:00 — 노을 시간대 산책 후 저녁 데이트`,
      wednesday &&
        `• ${formatShortDate(wednesday)} 저녁 7:30 이후 — 짧은 평일 티타임`,
    ].filter(Boolean);
    const wishlistPlace =
      places.find((p) => p.status !== "visited")?.name ?? "조용한 루프탑 카페";
    return `[${coupleName}]\n다가오는 일정\n${busyList}\n\n💡 이런 시간은 어때요?\n${
      slots.join("\n") || "• 앞으로 4주 동안 토요일과 수요일에 모두 일정이 있어요."
    }\n\n📍 추천 데이트 코스\n'${wishlistPlace}' 방문 → 근처 산책하며 오늘의 질문 나누기`;
  }

  if (action === "anniversary_message") {
    const recentMem =
      consent.memories && memories[0]
        ? `'${memories[0].title}'(${memories[0].locationName})`
        : "함께 웃었던 평범한 저녁들";
    return `사랑하는 너에게,\n\n우리가 처음 만난 ${req.startedAt}부터 오늘까지, 계절이 여러 번 바뀌는 동안 늘 내 곁을 지켜줘서 정말 고마워.\n특히 ${recentMem}에서 나눴던 따뜻한 대화가 아직도 생생해.\n거창한 이벤트보다 너와 함께 밥을 먹고 하루를 나누는 매일이 내게는 가장 큰 선물이야.\n앞으로도 우리의 OUR DAYS를 다정한 추억들로 천천히 채워 가자. 많이 사랑해!`;
  }

  if (action === "trip_plan") {
    const targetTravel =
      bucketLists.find(
        (b) => b.category === "travel" && b.status !== "completed"
      )?.title ?? "감성 바다 1박 2일 여행";
    const spots = places
      .filter((p) => p.status !== "visited")
      .slice(0, 2)
      .map((p) => p.name)
      .join(", ");
    return `✈️ 추천 테마: ${targetTravel}\n\n[Day 1]\n• 10:00 출발 & 드라이브 플레이리스트 감상\n• 13:00 현지 대표 맛집 점심\n• 15:30 ${spots || "뷰 좋은 감성 카페"}에서 커피 & 폴라로이드 촬영\n• 19:00 숙소 체크인 및 저녁 만찬 · 오늘의 질문 나누기\n\n[Day 2]\n• 09:30 여유로운 아침 산책 & 브런치\n• 13:00 소품샵 구경 및 기념 마그넷 고르기\n• 16:00 귀가 후 추억 앨범에 사진 5장 바로 기록하기`;
  }

  if (action === "bucket_analysis") {
    const total = bucketLists.length;
    if (total === 0) return "아직 등록한 목표가 없어요. 첫 목표를 추가해 보세요!";
    const done = bucketLists.filter((b) => b.status === "completed").length;
    const avg = Math.round(
      bucketLists.reduce((a, b) => a + b.progress, 0) / total
    );
    const nextGoal = bucketLists
      .filter((b) => b.status !== "completed")
      .sort((a, b) => b.progress - a.progress)[0];
    return `📊 버킷리스트 종합 리포트\n• 전체 목표: ${total}개 (완료 ${done}개 · 평균 진행률 ${avg}%)\n• 가장 달성이 가까운 목표: ${
      nextGoal
        ? `'${nextGoal.title}' (현재 ${nextGoal.progress}%, 목표일 ${nextGoal.targetDate})`
        : "모든 목표를 달성했어요!"
    }\n\n✨ 실천 팁\n진행 중인 목표를 이번 달 공동 캘린더에 작은 단계(예약, 준비물 체크)로 하나만 연결해 보세요.`;
  }

  // monthly_summary
  if (!consent.memories) {
    return "위의 'AI 분석 동의'에서 공동 추억을 켜면 지난 한 달의 기록을 모아 보여 드려요.";
  }
  const monthAgo = format(subDays(new Date(), 30), "yyyy-MM-dd");
  const recent = memories.filter((m) => m.date >= monthAgo);
  if (recent.length === 0) {
    return "지난 한 달 동안 기록한 추억이 아직 없어요. 오늘의 순간을 하나 남겨 보는 건 어떨까요?";
  }
  const memLines = recent
    .slice(0, 6)
    .map((m) => `• ${m.date} · ${m.title} (${m.locationName})`)
    .join("\n");
  return `📖 ${coupleName} — 지난 한 달\n추억 ${recent.length}개를 남겼어요.\n${memLines}\n\n이번 달이 끝나기 전에 가장 좋았던 사진 한 장을 함께 골라 보세요!`;
}

/** AI 서버 없이, 기기 안의 기록을 정해진 틀에 넣어 만드는 제안 */
export function buildLocalSuggestion(req: AssistantRequest): AssistantResult {
  return {
    title: getAssistantTitle(req.action),
    content: buildContent(req),
    mode: "기본 제안 (AI 미연결)",
  };
}
