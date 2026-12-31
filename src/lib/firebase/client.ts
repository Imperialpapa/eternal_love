import {
  clearSession,
  loadSession,
  saveSession,
  type Session,
} from "@/lib/storage";

const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const databaseUrl = process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL;

/** 두 휴대폰을 연결할 수 있는 배포인지 */
export const CAN_SYNC = Boolean(apiKey && databaseUrl);

// 지하철처럼 연결이 붙잡힌 채 응답이 없는 곳에서 무한정 기다리지 않는다.
const TIMEOUT_MS = 30_000;
// 화면을 닫아도 끝까지 보내 달라고 부탁할 수 있는 크기(브라우저 한도는 64KB, 한글은 한 자에 3바이트)
const KEEPALIVE_CHARS = 20_000;
/** 로그인은 한 시간 동안 쓸 수 있다. 쓰는 도중에 끝나지 않게 조금 일찍 새로 받는다. */
const RENEW_EARLY_SECONDS = 300;
const PERMISSION_DENIED = "Permission denied";

/** 서버가 요청을 받아 주지 않았을 때. 서버에 닿지 못했으면 status가 0이다. */
export class FirebaseError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

async function send(
  url: string | URL,
  init: RequestInit = {},
  timeout = TIMEOUT_MS
): Promise<unknown> {
  let status: number;
  let answer;
  try {
    const response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout?.(timeout),
    });
    const text = await response.text();
    answer = text ? JSON.parse(text) : null;
    status = response.status;
  } catch (err) {
    throw new FirebaseError(0, String(err));
  }
  if (status < 400) return answer;
  // 까닭을 데이터베이스는 글로, 로그인 서버는 { message }로 알려 준다.
  const { error } = answer ?? {};
  throw new FirebaseError(status, String(error?.message ?? error));
}

async function startSession(
  uid: string,
  token: string,
  refreshToken: string,
  seconds: string
): Promise<Session> {
  const lifetime = Number(seconds) - RENEW_EARLY_SECONDS;
  const session = {
    uid,
    token,
    refreshToken,
    renewAt: Date.now() + lifetime * 1000,
  };
  await saveSession(session);
  return session;
}

let renewing: Promise<Session | null> | null = null;

/** 여러 요청이 함께 부탁해도 한 번만 받는다. 서버에서 없어진 계정이면 null */
function renew({ refreshToken }: Session): Promise<Session | null> {
  renewing ??= send(`https://securetoken.googleapis.com/v1/token?key=${apiKey}`, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  })
    .then(
      (answer) => {
        const a = answer as Record<string, string>;
        return startSession(a.user_id, a.id_token, a.refresh_token, a.expires_in);
      },
      async (err: FirebaseError) => {
        const isGone =
          /TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/;
        if (!isGone.test(err.message)) throw err;
        await clearSession();
        return null;
      }
    )
    .finally(() => {
      renewing = null;
    });
  return renewing;
}

/** 이 기기의 로그인. 없으면 null. expired는 서버가 더는 받아 주지 않는 로그인이다. */
async function getSession(expired?: Session): Promise<Session | null> {
  const session = await loadSession();
  if (!session) return null;
  const isOld =
    Date.now() > session.renewAt || session.token === expired?.token;
  return isOld ? renew(session) : session;
}

/** 이 기기의 계정이 없으면 만들고 그 id를 돌려준다. 이메일이나 비밀번호는 쓰지 않는다. */
export async function signIn(): Promise<string> {
  const session = await getSession();
  if (session) return session.uid;
  const answer = (await send(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnSecureToken: true }),
    }
  )) as Record<string, string>;
  const { localId, idToken, refreshToken, expiresIn } = answer;
  return (await startSession(localId, idToken, refreshToken, expiresIn)).uid;
}

function urlOf(
  path: string,
  { token }: Session,
  query: Record<string, string> = {}
): URL {
  const url = new URL(`/${path}.json`, databaseUrl);
  url.search = String(new URLSearchParams({ ...query, auth: token }));
  return url;
}

/**
 * 서버가 이 로그인을 받아 주는지. 만료된 로그인에도 규칙에 어긋난 요청과 똑같이 답하므로,
 * 로그인만 하면 읽을 수 있는 곳을 읽어 보고 가린다.
 */
const isAccepted = (session: Session): Promise<boolean> =>
  send(urlOf("ready", session)).then(
    () => true,
    (err: FirebaseError) => {
      if (err.status !== 401) throw err;
      return false;
    }
  );

export async function request<T>(
  method: "GET" | "PUT" | "PATCH" | "DELETE",
  path: string,
  options: {
    query?: Record<string, string>;
    body?: unknown;
    timeout?: number;
  } = {}
): Promise<T> {
  const query = { ...options.query };
  let init: RequestInit = {};
  if (method !== "GET") {
    // 다른 방식으로 보내면 브라우저가 매번 허락부터 받느라 두 배로 걸린다.
    query["x-http-method-override"] = method;
    query.print = "silent";
    const body = JSON.stringify(options.body ?? null);
    init = { method: "POST", body, keepalive: body.length < KEEPALIVE_CHARS };
  }
  let expired: Session | undefined;
  for (;;) {
    const session = await getSession(expired);
    if (!session) throw new FirebaseError(401, PERMISSION_DENIED);
    try {
      const url = urlOf(path, session, query);
      return (await send(url, init, options.timeout)) as T;
    } catch (err) {
      // 휴대폰 시계를 돌려놓았다면 만료된 로그인을 쓰고 있을 수 있다. 새로 받아 한 번 더 보낸다.
      const { status } = err as FirebaseError;
      if (expired || status !== 401 || (await isAccepted(session))) throw err;
      expired = session;
    }
  }
}

/** 그 자리의 값이 바뀔 때마다 서버가 알려 주는 연결을 연다. */
export async function openStream(path: string): Promise<EventSource> {
  const session = await getSession();
  if (!session) throw new FirebaseError(401, PERMISSION_DENIED);
  return new EventSource(urlOf(path, session));
}
