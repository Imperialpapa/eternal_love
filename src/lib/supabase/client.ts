import type { SupabaseClient } from "@supabase/supabase-js";
import { sessionStorage } from "@/lib/storage";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** 두 휴대폰을 연결할 수 있는 배포인지 */
export const CAN_SYNC = Boolean(url && publishableKey);

// 지하철처럼 연결이 붙잡힌 채 응답이 없는 곳에서 무한정 기다리지 않는다.
const TIMEOUT_MS = 30_000;
// 화면을 닫아도 끝까지 보내 달라고 부탁할 수 있는 크기(브라우저 한도는 64KB, 한글은 한 자에 3바이트)
const KEEPALIVE_CHARS = 20_000;

const patientFetch: typeof fetch = (input, init) =>
  fetch(input, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout?.(TIMEOUT_MS),
    keepalive:
      typeof init?.body === "string" && init.body.length < KEEPALIVE_CHARS,
  });

let client: Promise<SupabaseClient> | null = null;

/** 연결하지 않은 휴대폰은 받지 않아도 되도록, 필요할 때 라이브러리를 읽는다. */
export function getSupabase(): Promise<SupabaseClient> {
  client ??= import("@supabase/supabase-js").then(
    ({ createClient }) =>
      createClient(url as string, publishableKey as string, {
        auth: { storage: sessionStorage, detectSessionInUrl: false },
        global: { fetch: patientFetch },
      }),
    (err) => {
      client = null;
      throw err;
    }
  );
  return client;
}
