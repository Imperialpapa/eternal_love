import { NextResponse } from "next/server";

/**
 * Google Calendar API 연동 엔드포인트 (설계서 3.2 & 6장)
 * OAuth 토큰은 서버 측에서만 안전하게 관리(설계서 8장)합니다.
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
      message: "Google Calendar OAuth 연동이 준비되어 있습니다.",
    });
  }

  return NextResponse.json({
    configured: false,
    message:
      "로컬 모드에서는 .ics 파일 내보내기로 Google/Apple 캘린더에 바로 가져올 수 있으며, .env.local에 GOOGLE_CLIENT_ID/SECRET을 설정하면 양방향 API 동기화가 활성화됩니다.",
  });
}
