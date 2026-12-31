import { NextResponse } from "next/server";

/**
 * Google Calendar API 연동 엔드포인트 (설계서 3.2 & 6장)
 * OAuth 토큰은 서버 측에서만 안전하게 관리(설계서 8장)합니다.
 *
 * 아직 인증 주소만 만든다. 콜백(토큰 교환)과 동기화가 없어 화면에서는 쓰지 않는다.
 */
export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;

  if (clientId && redirectUri) {
    const scope = encodeURIComponent(
      "https://www.googleapis.com/auth/calendar.events"
    );
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
      clientId
    )}&redirect_uri=${encodeURIComponent(
      redirectUri
    )}&response_type=code&scope=${scope}&access_type=offline&prompt=consent`;

    return NextResponse.json({
      configured: true,
      authUrl,
      message: "인증 주소만 준비되어 있고, 동기화는 아직 구현되지 않았습니다.",
    });
  }

  return NextResponse.json({
    configured: false,
    message:
      "Google 캘린더 동기화는 아직 준비 중입니다. 캘린더 화면의 .ics 내보내기로 일정을 옮길 수 있습니다.",
  });
}
