import { addDays, format, subDays } from "date-fns";
import { plural, t, type Language } from "@/lib/language";
import { formatShortDate } from "@/lib/utils";

export interface AssistantRequest {
  action:
    | "free_time"
    | "anniversary_message"
    | "trip_plan"
    | "bucket_analysis"
    | "monthly_summary";
  language: Language;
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

const TITLES: Record<AssistantRequest["action"], () => string> = {
  free_time: () =>
    t("만날 수 있는 시간 & 맞춤 데이트 제안", "Time to meet & date ideas"),
  anniversary_message: () =>
    t("공동 추억 기반 기념일 메시지 초안", "Anniversary message draft"),
  trip_plan: () =>
    t("두 사람만을 위한 여행 일정 초안", "Trip plan for the two of you"),
  bucket_analysis: () =>
    t("공동 버킷리스트 달성 현황 분석", "Bucket list review"),
  monthly_summary: () =>
    t("지난 한 달의 추억 요약", "Memories of the past month"),
};

export function getAssistantTitle(action: AssistantRequest["action"]): string {
  return (
    TITLES[action]?.() ??
    t("커플 어시스턴트 제안", "Couple assistant suggestion")
  );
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
      ? t(
          "• 일정 분석에 동의하지 않아 등록된 일정은 반영하지 않았어요.",
          "• Your events weren't used, because you haven't allowed Schedule."
        )
      : events.length === 0
      ? t("• 등록된 일정이 없어요.", "• No events yet.")
      : events
          .slice(0, 4)
          .map((e) => `• ${e.startDate} ${e.startTime} — ${e.title}`)
          .join("\n");
    const busyDates = new Set(events.map((e) => e.startDate));
    const saturday = nextFreeDay(6, busyDates);
    const wednesday = nextFreeDay(3, busyDates);
    const slots = [
      saturday &&
        t(
          `• ${formatShortDate(
            saturday
          )} 오후 4:30 ~ 9:00 — 노을 시간대 산책 후 저녁 데이트`,
          `• ${formatShortDate(
            saturday
          )}, 4:30–9:00 pm — a walk at sunset, then dinner`
        ),
      wednesday &&
        t(
          `• ${formatShortDate(wednesday)} 저녁 7:30 이후 — 짧은 평일 티타임`,
          `• ${formatShortDate(
            wednesday
          )}, after 7:30 pm — a short weekday tea break`
        ),
    ].filter(Boolean);
    const wishlistPlace =
      places.find((p) => p.status !== "visited")?.name ??
      t("조용한 루프탑 카페", "A quiet rooftop cafe");
    const freeSlots =
      slots.join("\n") ||
      t(
        "• 앞으로 4주 동안 토요일과 수요일에 모두 일정이 있어요.",
        "• Every Saturday and Wednesday in the next 4 weeks is taken."
      );
    return t(
      `[${coupleName}]\n다가오는 일정\n${busyList}\n\n💡 이런 시간은 어때요?\n${freeSlots}\n\n📍 추천 데이트 코스\n'${wishlistPlace}' 방문 → 근처 산책하며 오늘의 질문 나누기`,
      `[${coupleName}]\nComing up\n${busyList}\n\n💡 How about these times?\n${freeSlots}\n\n📍 Date idea\nVisit “${wishlistPlace}” → talk about today's question on a walk nearby`
    );
  }

  if (action === "anniversary_message") {
    const recentMem =
      consent.memories && memories[0]
        ? t(
            `'${memories[0].title}'(${memories[0].locationName})`,
            `“${memories[0].title}” (${memories[0].locationName})`
          )
        : t(
            "함께 웃었던 평범한 저녁들",
            "the ordinary evenings we spent laughing"
          );
    return t(
      `사랑하는 너에게,\n\n우리가 처음 만난 ${req.startedAt}부터 오늘까지, 계절이 여러 번 바뀌는 동안 늘 내 곁을 지켜줘서 정말 고마워.\n특히 ${recentMem}에서 나눴던 따뜻한 대화가 아직도 생생해.\n거창한 이벤트보다 너와 함께 밥을 먹고 하루를 나누는 매일이 내게는 가장 큰 선물이야.\n앞으로도 우리의 OUR DAYS를 다정한 추억들로 천천히 채워 가자. 많이 사랑해!`,
      `My love,\n\nSince the day we met, ${req.startedAt}, the seasons have changed many times, and you have always been by my side. Thank you.\nI still remember the warm talks we had, especially from ${recentMem}.\nMore than any big event, my greatest gift is simply eating together and sharing each day with you.\nLet's keep filling OUR DAYS with sweet memories. I love you so much!`
    );
  }

  if (action === "trip_plan") {
    const targetTravel =
      bucketLists.find(
        (b) => b.category === "travel" && b.status !== "completed"
      )?.title ?? t("감성 바다 1박 2일 여행", "A weekend by the sea");
    const spots =
      places
        .filter((p) => p.status !== "visited")
        .slice(0, 2)
        .map((p) => p.name)
        .join(", ") || t("뷰 좋은 감성 카페", "a cafe with a view");
    return t(
      `✈️ 추천 테마: ${targetTravel}\n\n[Day 1]\n• 10:00 출발 & 드라이브 플레이리스트 감상\n• 13:00 현지 대표 맛집 점심\n• 15:30 ${spots}에서 커피 & 폴라로이드 촬영\n• 19:00 숙소 체크인 및 저녁 만찬 · 오늘의 질문 나누기\n\n[Day 2]\n• 09:30 여유로운 아침 산책 & 브런치\n• 13:00 소품샵 구경 및 기념 마그넷 고르기\n• 16:00 귀가 후 추억 앨범에 사진 5장 바로 기록하기`,
      `✈️ Theme: ${targetTravel}\n\n[Day 1]\n• 10:00 Set off with your driving playlist\n• 13:00 Lunch at a local favorite\n• 15:30 Coffee & Polaroids: ${spots}\n• 19:00 Check in, have dinner and talk about today's question\n\n[Day 2]\n• 09:30 Slow morning walk & brunch\n• 13:00 Browse little shops and pick a souvenir magnet\n• 16:00 Head home and save 5 photos to your memories`
    );
  }

  if (action === "bucket_analysis") {
    const total = bucketLists.length;
    if (total === 0) {
      return t(
        "아직 등록한 목표가 없어요. 첫 목표를 추가해 보세요!",
        "No goals yet. Add your first one!"
      );
    }
    const done = bucketLists.filter((b) => b.status === "completed").length;
    const avg = Math.round(
      bucketLists.reduce((a, b) => a + b.progress, 0) / total
    );
    const nextGoal = bucketLists
      .filter((b) => b.status !== "completed")
      .sort((a, b) => b.progress - a.progress)[0];
    const closest = nextGoal
      ? t(
          `'${nextGoal.title}' (현재 ${nextGoal.progress}%, 목표일 ${nextGoal.targetDate})`,
          `“${nextGoal.title}” (${nextGoal.progress}% so far, target ${nextGoal.targetDate})`
        )
      : t("모든 목표를 달성했어요!", "you've reached them all!");
    return t(
      `📊 버킷리스트 종합 리포트\n• 전체 목표: ${total}개 (완료 ${done}개 · 평균 진행률 ${avg}%)\n• 가장 달성이 가까운 목표: ${closest}\n\n✨ 실천 팁\n진행 중인 목표를 이번 달 공동 캘린더에 작은 단계(예약, 준비물 체크)로 하나만 연결해 보세요.`,
      `📊 Bucket list report\n• Goals: ${total} (${done} done · ${avg}% on average)\n• Closest to done: ${closest}\n\n✨ Tip\nPick one goal in progress and put one small step (a booking, a packing list) on your shared calendar this month.`
    );
  }

  // monthly_summary
  if (!consent.memories) {
    return t(
      "위의 'AI 분석 동의'에서 공동 추억을 켜면 지난 한 달의 기록을 모아 보여 드려요.",
      "Turn on “Shared memories” under “It may use” above to see your past month."
    );
  }
  const monthAgo = format(subDays(new Date(), 30), "yyyy-MM-dd");
  const recent = memories.filter((m) => m.date >= monthAgo);
  if (recent.length === 0) {
    return t(
      "지난 한 달 동안 기록한 추억이 아직 없어요. 오늘의 순간을 하나 남겨 보는 건 어떨까요?",
      "No memories from the past month yet. How about saving a moment from today?"
    );
  }
  const memLines = recent
    .slice(0, 6)
    .map((m) => `• ${m.date} · ${m.title} (${m.locationName})`)
    .join("\n");
  return t(
    `📖 ${coupleName} — 지난 한 달\n추억 ${recent.length}개를 남겼어요.\n${memLines}\n\n이번 달이 끝나기 전에 가장 좋았던 사진 한 장을 함께 골라 보세요!`,
    `📖 ${coupleName} — the past month\nYou saved ${plural(
      recent.length,
      "memory",
      "memories"
    )}.\n${memLines}\n\nBefore the month ends, pick your favorite photo together!`
  );
}

/** AI 서버 없이, 기기 안의 기록을 정해진 틀에 넣어 만드는 제안 */
export function buildLocalSuggestion(req: AssistantRequest): AssistantResult {
  return {
    title: getAssistantTitle(req.action),
    content: buildContent(req),
    mode: t("기본 제안 (AI 미연결)", "Basic suggestion (AI not connected)"),
  };
}
