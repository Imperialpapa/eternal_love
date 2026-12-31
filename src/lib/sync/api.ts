import type { AuthError, PostgrestError } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { toJson, type Change, type SyncResponse } from "@/lib/sync/records";

/**
 * offline: 서버에 닿지 못함 / lost: 이 기기의 연결이 서버에서 끊어짐
 * badData: 보낸 기록을 서버가 저장할 수 없음 / full: 서버 저장 공간이 가득 참
 * refused: 그 밖에 서버가 거절함(message를 그대로 보여 준다)
 */
type ServerErrorKind = "offline" | "lost" | "badData" | "full" | "refused";

export class ServerError extends Error {
  constructor(
    readonly kind: ServerErrorKind,
    message: string
  ) {
    super(message);
  }
}

const OFFLINE_MESSAGE =
  "서버에 연결하지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
const LOST_MESSAGE = "이 휴대폰의 연결이 끊어졌어요.";

/** SQL 함수가 보내는 오류(supabase/migrations) */
const MESSAGES: Record<string, string> = {
  bad_code: "초대 코드가 맞지 않거나 24시간이 지났어요. 새 코드를 받아 주세요.",
  same_device:
    "이 휴대폰에서 만든 상대방용 코드예요. 상대방 휴대폰에서 입력해 주세요.",
};

function fromAuthError(error: AuthError): ServerError {
  if (error.name === "AuthRetryableFetchError") {
    return new ServerError("offline", OFFLINE_MESSAGE);
  }
  if (error.code === "anonymous_provider_disabled") {
    return new ServerError(
      "refused",
      "서버에서 새 기기 등록이 꺼져 있어요. Supabase의 Authentication 설정에서 익명 로그인을 켜 주세요."
    );
  }
  if (error.status === 429) {
    return new ServerError(
      "refused",
      "잠깐 사이에 너무 많이 시도했어요. 한 시간 뒤에 다시 해 주세요."
    );
  }
  return new ServerError("refused", `로그인하지 못했어요. (${error.message})`);
}

function fromDatabaseError(error: PostgrestError, status: number): ServerError {
  if (status === 0) return new ServerError("offline", OFFLINE_MESSAGE);
  if (error.message === "not_connected") {
    return new ServerError("lost", LOST_MESSAGE);
  }
  if (error.message === "full") {
    return new ServerError("full", "서버의 저장 공간이 가득 찼어요.");
  }
  if (/^2[23]/.test(error.code)) {
    return new ServerError("badData", error.message);
  }
  if (error.code === "PGRST202") {
    return new ServerError(
      "refused",
      "서버 준비가 끝나지 않았어요. Supabase의 SQL Editor에서 supabase/migrations의 파일을 실행해 주세요."
    );
  }
  return new ServerError(
    "refused",
    MESSAGES[error.message] ??
      `서버에 문제가 생겼어요. (${status} ${error.message.slice(0, 100)})`
  );
}

/** 서버 함수를 부른다. 로그인이 풀려 있으면 lost로 알린다. */
async function call<T>(
  name: string,
  args: Record<string, unknown> = {}
): Promise<T> {
  const supabase = await getSupabase().catch(() => {
    throw new ServerError("offline", OFFLINE_MESSAGE);
  });
  // 로그인 갱신에 실패한 채 부르면 '권한 없음'이 되어 연결이 끊긴 것과 구별할 수 없다.
  const { data: auth, error: authError } = await supabase.auth.getSession();
  if (authError?.name === "AuthRetryableFetchError") {
    throw fromAuthError(authError);
  }
  if (!auth.session) throw new ServerError("lost", LOST_MESSAGE);

  const { data, error, status } = await supabase.rpc(name, args);
  if (!error) return data as T;
  // 휴대폰 시계가 틀리면 만료된 로그인을 쓰고 있을 수 있다. 다음 시도를 위해 갱신한다.
  if (status === 401) await supabase.auth.refreshSession();
  throw fromDatabaseError(error, status);
}

export function sync(since: number, changes: Change[]): Promise<SyncResponse> {
  return call("sync", { since, changes: JSON.parse(toJson(changes)) });
}

/** 이 기기의 계정이 없으면 만든다. 이메일이나 비밀번호는 쓰지 않는다. */
async function signIn(): Promise<void> {
  const supabase = await getSupabase().catch(() => {
    throw new ServerError("offline", OFFLINE_MESSAGE);
  });
  const { data, error: refreshError } = await supabase.auth.getSession();
  if (data.session) return;
  if (refreshError?.name === "AuthRetryableFetchError") {
    throw fromAuthError(refreshError);
  }
  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw fromAuthError(error);
}

export async function createCouple(me: string, partner: string): Promise<string> {
  await signIn();
  return call("create_couple", { me, partner });
}

export interface Invite {
  code: string;
  expiresAt: string;
}

export function createInvite(person: string): Promise<Invite> {
  return call("create_invite", { for_person: person });
}

export async function joinCouple(
  code: string
): Promise<{ coupleId: string; person: string }> {
  await signIn();
  return call("join_couple", { invite_code: code });
}

/** 서버에 있는 기록을 처음부터 모두 받는다. */
export async function downloadAll(): Promise<SyncResponse[]> {
  const responses: SyncResponse[] = [];
  let since = 0;
  for (;;) {
    const response = await sync(since, []);
    responses.push(response);
    if (!response.more) return responses;
    since = response.rev;
  }
}

export function removeMyOtherDevices(): Promise<void> {
  return call("remove_my_other_devices");
}

/** 이 기기의 연결을 끊는다. 마지막 기기라면 서버의 기록과 사진도 지운다. */
export async function leaveCouple(
  coupleId: string,
  isLastDevice: boolean
): Promise<void> {
  if (isLastDevice) await deleteAllPhotos(coupleId);
  await call("leave_couple");
  await signOut();
}

/** 서버에 닿지 않아도 이 기기의 로그인 정보는 지운다. */
export async function signOut(): Promise<void> {
  const supabase = await getSupabase();
  await supabase.auth.signOut({ scope: "local" });
}

const PHOTO_BUCKET = "photos";

/** 사진 저장소의 오류. 다시 해 볼 만한 것만 예외로 던진다. */
function throwIfTemporary(error: { status?: number }): void {
  const { status } = error;
  if (!status || status === 401 || status === 403 || status === 429 || status >= 500) {
    throw new ServerError("offline", OFFLINE_MESSAGE);
  }
}

/** 이미 올라가 있는 사진이면 그대로 둔다. */
export async function uploadPhoto(
  coupleId: string,
  key: string,
  photo: string
): Promise<void> {
  const supabase = await getSupabase();
  const body = await (await fetch(photo)).blob();
  const { error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(`${coupleId}/${key}`, body, { contentType: body.type });
  if (error) throwIfTemporary(error);
}

/** 서버에 없는 사진이면 null */
export async function downloadPhoto(
  coupleId: string,
  key: string
): Promise<string | null> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .download(`${coupleId}/${key}`);
  if (error) {
    throwIfTemporary(error);
    return null;
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(data);
  });
}

export async function deletePhotos(
  coupleId: string,
  keys: string[]
): Promise<void> {
  const supabase = await getSupabase();
  const { error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .remove(keys.map((key) => `${coupleId}/${key}`));
  if (error) throwIfTemporary(error);
}

async function deleteAllPhotos(coupleId: string): Promise<void> {
  const supabase = await getSupabase();
  for (;;) {
    const { data, error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .list(coupleId, { limit: 500 });
    if (error) throwIfTemporary(error);
    if (!data?.length) return;
    await deletePhotos(coupleId, data.map((file) => file.name));
  }
}

export interface Channel {
  /** 알림이 이어져 있는지. 끊기면 스스로 다시 연결한다. */
  isLive: () => boolean;
  stop: () => void;
}

/** 다른 기기가 기록을 저장할 때마다 새 번호를 알려 준다. */
export async function listen(
  coupleId: string,
  on: { onLive: () => void; onRevision: (rev: number) => void }
): Promise<Channel> {
  const supabase = await getSupabase();
  const channel = supabase
    .channel(`couple-${coupleId}`)
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "couples",
        filter: `id=eq.${coupleId}`,
      },
      (change) => on.onRevision(Number(change.new.rev))
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") on.onLive();
    });
  return {
    isLive: () => channel.state === "joined",
    stop: () => void supabase.removeChannel(channel),
  };
}
