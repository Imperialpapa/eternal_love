import type { AuthError, PostgrestError } from "@supabase/supabase-js";
import { t } from "@/lib/language";
import { clearSession } from "@/lib/storage";
import { getSupabase } from "@/lib/supabase/client";
import { toJson, type Change, type SyncResponse } from "@/lib/sync/records";

/**
 * offline: 서버에 닿지 못함 / lost: 이 기기의 연결이 서버에서 끊어짐
 * badData: 보낸 기록을 서버가 저장할 수 없음 / full: 서버 저장 공간이 가득 참
 * refused: 그 밖에 서버가 거절함
 */
type ServerErrorKind = "offline" | "lost" | "badData" | "full" | "refused";

export class ServerError extends Error {
  constructor(
    readonly kind: ServerErrorKind,
    /** 화면에 보여 줄 설명. 보여 줄 때의 언어로 만든다. */
    readonly describe: () => string
  ) {
    super(describe());
  }
}

/** 무엇이 던져졌든 화면에 보여 줄 수 있는 오류로 바꾼다. */
export function toServerError(err: unknown): ServerError {
  if (err instanceof ServerError) return err;
  return new ServerError("refused", () =>
    t(
      `뜻밖의 문제가 생겼어요. (${String(err)})`,
      `Something unexpected happened. (${String(err)})`
    )
  );
}

const offline = () =>
  new ServerError("offline", () =>
    t(
      "서버에 연결하지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.",
      "The server can't be reached. Check your internet connection and try again."
    )
  );

const lost = () =>
  new ServerError("lost", () =>
    t(
      "이 휴대폰의 연결이 끊어졌어요.",
      "This phone is no longer connected."
    )
  );

/** SQL 함수가 보내는 오류(supabase/migrations) */
const DATABASE_ERRORS: Record<string, () => string> = {
  taken: () =>
    t(
      "이 서버에는 이미 공간이 있어요. 상대방이 먼저 만들었다면 초대 코드를 받아 연결해 주세요. 더는 열 수 없는 예전 공간이라면 README의 '공간 지우기'를 봐 주세요.",
      "This server already has a space. If your partner made it, ask them for an invite code. If it's an old one that can't be opened any more, the README explains how to delete it (“공간 지우기”)."
    ),
  bad_code: () =>
    t(
      "초대 코드가 맞지 않아요. 이미 썼거나 24시간이 지난 코드라면 새로 받아 주세요.",
      "This invite code doesn't work. If it was already used or is older than 24 hours, ask for a new one."
    ),
  same_device: () =>
    t(
      "이 휴대폰에서 만든 상대방용 코드예요. 상대방 휴대폰에서 입력해 주세요.",
      "This code was made on this phone for your partner. Enter it on their phone."
    ),
};

function fromAuthError(error: AuthError): ServerError {
  if (error.name === "AuthRetryableFetchError") return offline();
  if (error.code === "anonymous_provider_disabled") {
    return new ServerError("refused", () =>
      t(
        "서버에서 새 기기 등록이 꺼져 있어요. Supabase의 Authentication 설정에서 익명 로그인을 켜 주세요.",
        "The server doesn't accept new devices. Turn on anonymous sign-ins in Supabase under Authentication."
      )
    );
  }
  if (error.status === 429) {
    return new ServerError("refused", () =>
      t(
        "잠깐 사이에 너무 많이 시도했어요. 한 시간 뒤에 다시 해 주세요.",
        "Too many attempts. Please try again in an hour."
      )
    );
  }
  return new ServerError("refused", () =>
    t(
      `로그인하지 못했어요. (${error.message})`,
      `Signing in failed. (${error.message})`
    )
  );
}

function fromDatabaseError(error: PostgrestError, status: number): ServerError {
  // 0은 인터넷이 끊긴 것, 502부터는 서버가 쉬거나 잠깐 닿지 않는 것이다.
  if (status === 0 || status >= 502) return offline();
  if (error.message === "not_connected") return lost();
  if (error.message === "full") {
    return new ServerError("full", () =>
      t("서버의 저장 공간이 가득 찼어요.", "The server is out of space.")
    );
  }
  if (/^2[23]/.test(error.code)) {
    return new ServerError("badData", () => error.message);
  }
  if (error.code === "PGRST202") {
    return new ServerError("refused", () =>
      t(
        "서버 준비가 끝나지 않았어요. Supabase의 SQL Editor에서 supabase/migrations의 파일을 실행해 주세요.",
        "The server isn't set up yet. Run the file in supabase/migrations in Supabase's SQL Editor."
      )
    );
  }
  const details = `${status} ${error.message.slice(0, 100)}`;
  return new ServerError(
    "refused",
    DATABASE_ERRORS[error.message] ??
      (() =>
        t(
          `서버에 문제가 생겼어요. (${details})`,
          `The server has a problem. (${details})`
        ))
  );
}

/** 서버 함수를 부른다. 로그인이 풀려 있으면 lost로 알린다. */
async function call<T>(
  name: string,
  args: Record<string, unknown> = {}
): Promise<T> {
  const supabase = await getSupabase().catch(() => {
    throw offline();
  });
  for (let retried = false; ; retried = true) {
    // 로그인 갱신에 실패한 채 부르면 '권한 없음'이 되어 연결이 끊긴 것과 구별할 수 없다.
    const { data: auth, error: authError } = await supabase.auth.getSession();
    if (authError?.name === "AuthRetryableFetchError") {
      throw fromAuthError(authError);
    }
    if (!auth.session) throw lost();

    const { data, error, status } = await supabase.rpc(name, args);
    if (!error) return data as T;
    // 휴대폰 시계가 틀리면 만료된 로그인을 쓰고 있을 수 있다. 갱신해서 한 번 더 부른다.
    if (status !== 401 || retried) throw fromDatabaseError(error, status);
    await supabase.auth.refreshSession();
  }
}

export function sync(since: number, changes: Change[]): Promise<SyncResponse> {
  return call("sync", { since, changes: JSON.parse(toJson(changes)) });
}

/** 이 기기의 계정이 없으면 만든다. 이메일이나 비밀번호는 쓰지 않는다. */
async function signIn(): Promise<void> {
  const supabase = await getSupabase().catch(() => {
    throw offline();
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

/** 아직 쓰지 않은 코드가 있으면 그 코드를 받는다. renew면 그 코드를 버리고 새로 만든다. */
export function createInvite(person: string, renew = false): Promise<Invite> {
  return call("create_invite", { for_person: person, renew });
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

/** 그 사람의 기기를 이 기기만 빼고 모두 끊는다. */
export function removeDevices(person: string): Promise<void> {
  return call("remove_devices", { of_person: person });
}

/** 이 기기의 연결을 끊는다. 마지막 기기라면 서버의 기록과 사진도 지운다. */
export async function leaveCouple(coupleId: string): Promise<void> {
  try {
    // 화면에 있는 기기 수는 오래된 것일 수 있어 서버에 다시 묻는다.
    const { devices } = await sync(Number.MAX_SAFE_INTEGER, []);
    const count = Object.values(devices).reduce((sum, n) => sum + n, 0);
    if (count <= 1) await deleteAllPhotos(coupleId);
    await call("leave_couple");
  } catch (err) {
    // 이미 끊어져 있었다면 이 기기만 정리하면 된다.
    if (!(err instanceof ServerError) || err.kind !== "lost") throw err;
  }
  await clearSession();
}

const PHOTO_BUCKET = "photos";

type PhotoError = { message: string; status?: number; statusCode?: string };

/** 저장소는 HTTP 400으로 답하면서 진짜 이유를 statusCode에 적는 일이 많다. */
const statusOf = (error: PhotoError) => Number(error.statusCode) || error.status;

function fromPhotoError(error: PhotoError): ServerError {
  const status = statusOf(error) ?? 0;
  // 401과 403은 로그인이 막 만료됐거나 연결이 끊긴 것이다. 기록을 맞출 때(sync) 가려진다.
  if (status < 400 || status >= 500 || [401, 403, 408, 429].includes(status)) {
    return offline();
  }
  const details = `${status} ${error.message.slice(0, 100)}`;
  return new ServerError("refused", () =>
    t(
      `서버가 사진을 받아 주지 않아요. (${details})`,
      `The server doesn't accept photos. (${details})`
    )
  );
}

/** 서버가 그 사진을 가지고 있게 되면 끝난다. */
export async function uploadPhoto(
  coupleId: string,
  key: string,
  photo: string
): Promise<void> {
  const supabase = await getSupabase();
  const file = await (await fetch(photo)).blob();
  // "image/svg+xml;charset=utf-8" 같은 종류에서 뒤에 붙은 말을 뺀다.
  const body = file.slice(0, file.size, file.type.split(";")[0]);
  const { error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(`${coupleId}/${key}`, body, { contentType: body.type });
  if (!error) return;
  const alreadyThere = statusOf(error) === 409 || /exists/i.test(error.message);
  // 너무 크거나 사진이 아닌 파일은 다시 보내도 받지 않는다. 기록이라도 전한다.
  const neverAccepted = [413, 415].includes(statusOf(error) ?? 0);
  if (!alreadyThere && !neverAccepted) throw fromPhotoError(error);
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
    if (statusOf(error) === 404 || /not.?found/i.test(error.message)) return null;
    throw fromPhotoError(error);
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(data);
  });
}

/** 지운 사진의 수를 돌려준다. */
export async function deletePhotos(
  coupleId: string,
  keys: string[]
): Promise<number> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .remove(keys.map((key) => `${coupleId}/${key}`));
  if (error) throw fromPhotoError(error);
  return data.length;
}

async function deleteAllPhotos(coupleId: string): Promise<void> {
  const supabase = await getSupabase();
  for (;;) {
    const { data, error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .list(coupleId, { limit: 500 });
    if (error) throw fromPhotoError(error);
    if (data.length === 0) return;
    const deleted = await deletePhotos(coupleId, data.map((file) => file.name));
    if (deleted === 0) return;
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
    .channel(`couple-${coupleId}`, {
      // 기본값으로는 서버가 변경을 듣기 전에 이어졌다고 알려서, 그 사이의 변경을 놓친다.
      config: { postgres_changes_options: { wait: true } },
    })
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
