import { NextResponse } from "next/server";
import {
  buildLocalSuggestion,
  getAssistantTitle,
  type AssistantRequest,
} from "@/lib/assistant";

/**
 * 주의: 이 주소는 로그인 없이 누구나 호출할 수 있다.
 * 로그인을 붙이기 전에 공개 배포에 OPENAI_API_KEY를 넣으면 다른 사람이 요금을 쓸 수 있다.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AssistantRequest;
    const title = getAssistantTitle(body.action);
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

    return NextResponse.json(buildLocalSuggestion(body));
  } catch {
    return NextResponse.json(
      { error: "요청을 처리하는 중 오류가 발생했습니다." },
      { status: 400 }
    );
  }
}
