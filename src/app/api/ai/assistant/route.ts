import { NextResponse } from "next/server";

interface AssistantRequest {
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
    status: string;
    progress: number;
    targetDate: string;
  }[];
  places: { name: string; category: string; status: string }[];
}

const TITLES: Record<AssistantRequest["action"], string> = {
  free_time: "만날 수 있는 시간 & 맞춤 데이트 제안",
  anniversary_message: "공동 추억 기반 기념일 메시지 초안",
  trip_plan: "두 사람만을 위한 여행 일정 초안",
  bucket_analysis: "공동 버킷리스트 달성 현황 분석",
  monthly_summary: "지난 한 달의 추억 요약",
};

function buildLocalFallback(req: AssistantRequest): string {
  const { action, coupleName, consent, events, memories, bucketLists, places } =
    req;

  if (action === "free_time") {
    const busyList = consent.schedule
      ? events
          .slice(0, 4)
          .map((e) => `• ${e.startDate} ${e.startTime} — ${e.title}`)
          .join("\n")
      : "• (일정 분석 미동의 상태: 기본 주말 저녁 시간 기준으로 추천합니다)";
    const wishlistPlace =
      places.find((p) => p.status !== "visited")?.name ?? "조용한 루프탑 카페";
    return `[${coupleName} 일정 분석 결과]\n현재 등록된 주요 일정:\n${busyList}\n\n💡 추천 만남 시간\n1) 이번 주 토요일 오후 4:30 ~ 9:00 — 노을 시간대 산책 후 저녁 데이트\n2) 다음 주 수요일 저녁 7:30 이후 — 짧은 평일 티타임\n\n📍 추천 데이트 코스\n저장해 둔 '${wishlistPlace}' 방문 → 근처 산책하며 오늘의 질문 나누기`;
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
      bucketLists.find((b) => b.status !== "completed")?.title ??
      "감성 바다 1박 2일 여행";
    const spots = places
      .filter((p) => p.status !== "visited")
      .slice(0, 2)
      .map((p) => p.name)
      .join(", ");
    return `✈️ 추천 테마: ${targetTravel}\n\n[Day 1]\n• 10:00 출발 & 드라이브 플레이리스트 감상\n• 13:00 현지 대표 맛집 점심\n• 15:30 ${spots || "뷰 좋은 감성 카페"}에서 커피 & 폴라로이드 촬영\n• 19:00 숙소 체크인 및 저녁 만찬 · 오늘의 질문 나누기\n\n[Day 2]\n• 09:30 여유로운 아침 산책 & 브런치\n• 13:00 소품샵 구경 및 기념 마그넷 고르기\n• 16:00 귀가 후 추억 앨범에 사진 5장 바로 기록하기`;
  }

  if (action === "bucket_analysis") {
    const total = bucketLists.length;
    const done = bucketLists.filter((b) => b.status === "completed").length;
    const avg =
      total > 0
        ? Math.round(
            bucketLists.reduce((a, b) => a + b.progress, 0) / total
          )
        : 0;
    const nextGoal = bucketLists
      .filter((b) => b.status !== "completed")
      .sort((a, b) => b.progress - a.progress)[0];
    return `📊 버킷리스트 종합 리포트\n• 전체 목표: ${total}개 (완료 ${done}개 · 평균 진행률 ${avg}%)\n• 가장 달성이 가까운 목표: ${
      nextGoal
        ? `'${nextGoal.title}' (현재 ${nextGoal.progress}%, 목표일 ${nextGoal.targetDate})`
        : "모든 목표를 달성했어요!"
    }\n\n✨ 실천 팁\n진행 중인 목표를 이번 달 공동 캘린더에 작은 마일스톤(예약, 준비물 체크)으로 1건만 연결해도 달성 속도가 2배 빨라집니다.`;
  }

  // monthly_summary
  const memLines =
    consent.memories && memories.length > 0
      ? memories
          .slice(0, 4)
          .map((m) => `• ${m.date} · ${m.title} (${m.locationName})`)
          .join("\n")
      : "• 공동 추억 분석 동의 시 최근 기록된 사진과 이야기를 자동으로 엮어 요약해 드립니다.";
  return `📖 ${coupleName} — 최근 추억 요약\n${memLines}\n\n두 분은 소소한 산책과 카페 데이트, 그리고 여행 기록을 균형 있게 쌓아가고 있어요. 이번 달이 끝나기 전 가장 좋았던 사진 한 장을 대표 앨범으로 지정해 보세요!`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AssistantRequest;
    const title = TITLES[body.action] ?? "AI 커플 어시스턴트 제안";
    const apiKey = process.env.OPENAI_API_KEY;

    if (apiKey) {
      const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
      const systemPrompt =
        "당신은 커플 라이프 플랫폼 OUR DAYS의 따뜻하고 실용적인 AI 커플 어시스턴트입니다. 전달된 최소 범위의 동의 데이터만 참고하여 한국어로 다정하고 구체적인 제안을 작성하세요.";

      const aiRes = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.7,
          messages: [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content: `요청 작업: ${title}\n데이터(동의 범위만 포함): ${JSON.stringify(
                body
              )}`,
            },
          ],
        }),
      });

      if (aiRes.ok) {
        const json = await aiRes.json();
        const text = json.choices?.[0]?.message?.content;
        if (text) {
          return NextResponse.json({
            title,
            content: text,
            mode: `OpenAI (${model})`,
          });
        }
      }
    }

    // Fallback: 스마트 로컬 데이터 분석 엔진
    return NextResponse.json({
      title,
      content: buildLocalFallback(body),
      mode: "로컬 스마트 분석 (OPENAI_API_KEY 미설정)",
    });
  } catch {
    return NextResponse.json(
      { error: "요청을 처리하는 중 오류가 발생했습니다." },
      { status: 400 }
    );
  }
}
