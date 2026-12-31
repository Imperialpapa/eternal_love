import {
  FirebaseError,
  openStream,
  request,
  signIn,
} from "@/lib/firebase/client";
import { t } from "@/lib/language";
import { clearSession } from "@/lib/storage";
import type { Change, SyncResponse } from "@/lib/sync/records";
import type { SyncRecord } from "@/types/domain";

/**
 * 서버(Firebase Realtime Database)와 이야기하는 곳. 누가 무엇을 읽고 쓸 수 있는지는
 * firebase/database.rules.json이 정하고, 규칙에 맞지 않는 요청은 서버가 거절한다.
 */

/**
 * offline: 서버에 닿지 못함 / lost: 이 기기의 연결이 서버에서 끊어짐
 * badData: 보낸 기록을 서버가 저장할 수 없음 / refused: 그 밖에 서버가 거절함
 */
type ServerErrorKind = "offline" | "lost" | "badData" | "refused";

export class ServerError extends Error {
  constructor(
    readonly kind: ServerErrorKind,
    /** 화면에 보여 줄 설명. 보여 줄 때의 언어로 만든다. */
    readonly describe: () => string
  ) {
    super(describe());
  }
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
    t("이 휴대폰의 연결이 끊어졌어요.", "This phone is no longer connected.")
  );

const badData = () =>
  new ServerError("badData", () =>
    t("서버가 저장할 수 없는 기록이에요.", "The server can't store this record.")
  );

const notReady = () =>
  new ServerError("refused", () =>
    t(
      "서버 준비가 끝나지 않았어요. README의 '두 휴대폰을 연결할 서버'를 보고 Firebase에 규칙을 게시해 주세요.",
      "The server isn't set up yet. Publish the rules in Firebase as described in the README (“두 휴대폰을 연결할 서버”)."
    )
  );

const taken = () =>
  new ServerError("refused", () =>
    t(
      "이 서버에는 이미 공간이 있어요. 상대방이 먼저 만들었다면 초대 코드를 받아 연결해 주세요. 더는 열 수 없는 예전 공간이라면 README의 '공간 지우기'를 봐 주세요.",
      "This server already has a space. If your partner made it, ask them for an invite code. If it's an old one that can't be opened any more, the README explains how to delete it (“공간 지우기”)."
    )
  );

const badCode = () =>
  new ServerError("refused", () =>
    t(
      "초대 코드가 맞지 않아요. 이미 썼거나 24시간이 지난 코드라면 새로 받아 주세요.",
      "This invite code doesn't work. If it was already used or is older than 24 hours, ask for a new one."
    )
  );

const sameDevice = () =>
  new ServerError("refused", () =>
    t(
      "이 휴대폰에서 만든 상대방용 코드예요. 상대방 휴대폰에서 입력해 주세요.",
      "This code was made on this phone for your partner. Enter it on their phone."
    )
  );

const photosFull = () =>
  new ServerError("refused", () =>
    t(
      "서버의 사진 공간이 가득 차서 새 사진을 보내지 못해요. 필요 없는 사진을 지워 주세요.",
      "The server has no room for more photos. Please delete some you don't need."
    )
  );

function fromFirebaseError({ status, message }: FirebaseError): ServerError {
  // 0은 인터넷이 끊긴 것, 502부터는 서버가 잠깐 닿지 않는 것이다.
  if (status === 0 || status >= 502) return offline();
  if (status === 401) return lost();
  if (
    /OPERATION_NOT_ALLOWED|ADMIN_ONLY_OPERATION|CONFIGURATION_NOT_FOUND/.test(
      message
    )
  ) {
    return new ServerError("refused", () =>
      t(
        "서버에서 새 기기 등록이 꺼져 있어요. Firebase의 Authentication에서 익명 로그인을 켜 주세요.",
        "The server doesn't accept new devices. Turn on anonymous sign-in in Firebase under Authentication."
      )
    );
  }
  if (status === 429 || /TOO_MANY_ATTEMPTS|QUOTA_EXCEEDED/.test(message)) {
    return new ServerError("refused", () =>
      t(
        "잠깐 사이에 너무 많이 시도했어요. 한 시간 뒤에 다시 해 주세요.",
        "Too many attempts. Please try again in an hour."
      )
    );
  }
  const details = `${status} ${message.slice(0, 100)}`;
  return new ServerError("refused", () =>
    t(
      `서버에 문제가 생겼어요. (${details})`,
      `The server has a problem. (${details})`
    )
  );
}

/** 무엇이 던져졌든 화면에 보여 줄 수 있는 오류로 바꾼다. */
export function toServerError(err: unknown): ServerError {
  if (err instanceof ServerError) return err;
  if (err instanceof FirebaseError) return fromFirebaseError(err);
  return new ServerError("refused", () =>
    t(
      `뜻밖의 문제가 생겼어요. (${String(err)})`,
      `Something unexpected happened. (${String(err)})`
    )
  );
}

/** 서버가 거절한 것은 null로 바꾸고, 다른 문제는 그대로 던진다. */
function nullIfRefused(err: unknown): null {
  if (err instanceof FirebaseError && err.status === 401) return null;
  throw err;
}

const read = <T>(path: string, query?: Record<string, string>, timeout?: number) =>
  request<T | null>("GET", `space/${path}`, { query, timeout });

/** 여러 자리를 한꺼번에 바꾼다. 하나라도 규칙에 맞지 않으면 아무것도 바뀌지 않고 false */
const update = (changes: Record<string, unknown>, timeout?: number) =>
  request("PATCH", "space", { body: changes, timeout }).then(
    () => true,
    (err) => nullIfRefused(err) ?? false
  );

/** 반드시 받아들여져야 하는 변경. 거절됐다면 이 기기의 연결이 끊어진 것이다. */
async function mustUpdate(changes: Record<string, unknown>): Promise<void> {
  if (!(await update(changes))) throw lost();
}

const SERVER_TIME = { ".sv": "timestamp" };
const increaseBy = (amount: number) => ({ ".sv": { increment: amount } });

/** 키에 쓸 수 없는 글자(. $ # [ ] /)를 바꿔 적는다. 앱이 만드는 id는 그대로다. */
const encodeKey = (id: string) =>
  encodeURIComponent(id)
    .replace(/[^\w%-]/g, (letter) => `%${letter.charCodeAt(0).toString(16)}`)
    .replaceAll("%", "~");
const decodeKey = (key: string) => decodeURIComponent(key.replaceAll("~", "%"));

// ----------------------------------------------------------------------------
// 기록
// ----------------------------------------------------------------------------

/** 한 번에 받는 기록의 수 */
const PAGE = 500;
/** 서버의 규칙과 같은 한도 */
const MAX_RECORD_CHARS = 100_000;
/** 브라우저가 한 서버에 동시에 여는 연결의 수 */
const ANSWERS_AT_ONCE = 6;

/** 상대방이 고칠 수 없는 기록에서 주인을 적은 항목 */
const OWNER_FIELDS: Record<string, string> = {
  users: "id",
  answers: "userId",
  moods: "userId",
  messages: "senderId",
  gratitudes: "authorId",
};

interface StoredRecord {
  rev: number;
  owner?: string;
  /** 기록의 JSON. 지운 기록에는 없다. */
  data?: string;
  /** 감사 일기의 공감. 상대방도 바꿀 수 있어 따로 둔다. */
  liked?: boolean;
}

interface Device {
  person: string;
  /** 들어올 때 쓴 초대 코드 */
  code?: string;
}

const pathOf = ({ kind, id }: { kind: string; id: string }) =>
  `records/${kind}:${encodeKey(id)}`;

function toJson(record: SyncRecord): string {
  const json = JSON.stringify(record);
  if (json.length > MAX_RECORD_CHARS) throw badData();
  return json;
}

function toUpdates(change: Change, rev: number): Record<string, unknown> {
  const { kind, id, data } = change;
  if (!data) return { [pathOf(change)]: { rev } };
  const owner = data[OWNER_FIELDS[kind]];
  if (kind === "answers") {
    // 상대방이 답하기 전에는 내용을 볼 수 없는 곳에 둔다.
    // 답변을 지우는 기능은 없다. 생긴다면 여기 둔 내용도 지워야 한다.
    const path = [data.questionId, owner, id].map((key) => encodeKey(String(key)));
    return {
      [pathOf(change)]: { rev, owner, data: toJson({ ...data, content: "" }) },
      [`answers/${path.join("/")}`]: toJson(data),
    };
  }
  const { likedByPartner: liked, ...rest } = data;
  return { [pathOf(change)]: { rev, owner, liked, data: toJson(rest as SyncRecord) } };
}

function fromStored(key: string, { data, liked }: StoredRecord): Change {
  const colon = key.indexOf(":");
  const record = data === undefined ? null : JSON.parse(data);
  if (record && liked !== undefined) record.likedByPartner = liked;
  return {
    kind: key.slice(0, colon),
    id: decodeKey(key.slice(colon + 1)),
    data: record,
  };
}

/**
 * 답변은 내용이 빠진 채 온다. 나도 답한 질문이면 그 질문의 답변을 모두 받아 채우고,
 * 서버가 거절하면 아직 가려진 답변으로 둔다.
 */
async function openAnswers(changes: Change[]): Promise<Change[]> {
  const byQuestion = new Map<string, Change[]>();
  const others: Change[] = [];
  for (const change of changes) {
    if (change.kind !== "answers" || !change.data) {
      others.push(change);
      continue;
    }
    const question = String(change.data.questionId);
    const data = { ...change.data, hidden: true };
    const closed = byQuestion.get(question) ?? [];
    byQuestion.set(question, [...closed, { ...change, data }]);
  }
  const waiting = [...byQuestion];
  const results: Change[] = [];
  const openNext = async () => {
    for (let next = waiting.pop(); next; next = waiting.pop()) {
      const [question, closed] = next;
      const byPerson = await read<Record<string, Record<string, string>>>(
        `answers/${encodeKey(question)}`
      ).catch(nullIfRefused);
      const opened = Object.values(byPerson ?? {}).flatMap((answers) =>
        Object.entries(answers).map(([id, json]) => ({
          kind: "answers",
          id: decodeKey(id),
          data: JSON.parse(json),
        }))
      );
      results.push(...(byPerson ? opened : closed));
    }
  };
  await Promise.all(Array.from({ length: ANSWERS_AT_ONCE }, openNext));
  return [...others, ...results];
}

/** since 뒤에 바뀐 기록과, 지금 연결된 기기를 받는다. */
async function pull(since: number): Promise<SyncResponse> {
  const [records, devices] = await Promise.all([
    read<Record<string, StoredRecord>>("records", {
      orderBy: '"rev"',
      startAt: String(since + 1),
      limitToFirst: String(PAGE),
    }),
    read<Record<string, Device>>("live/devices"),
  ]);
  const rows = Object.entries(records ?? {}).sort(
    ([, a], [, b]) => a.rev - b.rev
  );
  const counts: Record<string, number> = {};
  for (const { person } of Object.values(devices ?? {})) {
    const id = decodeKey(person);
    counts[id] = (counts[id] ?? 0) + 1;
  }
  return {
    rev: rows.at(-1)?.[1].rev ?? since,
    more: rows.length === PAGE,
    records: await openAnswers(rows.map(([key, row]) => fromStored(key, row))),
    rejected: [],
    devices: counts,
  };
}

/**
 * 이 기기의 변경을 올리고, since 뒤에 바뀐 기록을 받는다.
 * 그사이 다른 기기가 저장했다면 올리지 않고 받기만 한다. 합친 뒤 다시 부르면 된다.
 */
export async function sync(
  since: number,
  changes: Change[]
): Promise<SyncResponse> {
  let isSent = true;
  if (changes.length > 0) {
    const updates = changes.map((change, i) => toUpdates(change, since + i + 1));
    const rev = since + changes.length;
    isSent = await update(Object.assign({}, ...updates, { "live/rev": rev }));
  }
  const response = await pull(since);
  if (isSent || response.rev > since) return response;

  // 새로 바뀐 것이 없는데 거절됐으니 기록에 까닭이 있다. 한 건이 될 때까지 나눠 보내 찾는다.
  if (changes.length > 1) throw badData();
  const [{ kind, id }] = changes;
  // 서버에 있는 기록이면 상대방의 것이라 고칠 수 없는 것이다.
  if (!(await read(`${pathOf(changes[0])}/data`))) throw badData();
  return { ...response, rejected: [{ kind, id }] };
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

// ----------------------------------------------------------------------------
// 공간과 기기
// ----------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
/** 공간을 통째로 지울 때는 사진까지 지우느라 오래 걸릴 수 있다. */
const DELETE_TIMEOUT_MS = 120_000;

interface Invite {
  person: string;
  /** 만든 시각 */
  at?: number;
  /** 이 코드로 들어온 기기 */
  usedBy?: string;
}

/** 헷갈리는 0, O, 1, I를 뺀 32글자로 만든 여덟 자리. 약 1조 가지다. */
function randomCode(): string {
  const letters = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => letters[byte % 32]).join("");
}

/** 규칙을 게시하지 않았거나 누구나 읽을 수 있게 둔 서버에는 기록을 올리지 않는다. */
async function checkRules(): Promise<void> {
  const canRead = (path: string, query?: Record<string, string>) =>
    request("GET", path, { query }).then(
      () => true,
      (err) => nullIfRefused(err) ?? false
    );
  const [isPublished, isOpenToAll] = await Promise.all([
    canRead("ready"),
    canRead("", { shallow: "true" }),
  ]);
  if (!isPublished || isOpenToAll) throw notReady();
}

/** 새 공간을 만들고 이 기기를 연결한다. 만든 공간의 id를 돌려준다. */
export async function createCouple(me: string, partner: string): Promise<string> {
  const uid = await signIn();
  await checkRules();
  // 응답을 받지 못해 다시 부르거나, 상대방의 공간에 들어가다 만 기기일 수 있다.
  await leave(uid);
  const id = randomCode();
  const space = {
    id,
    people: { [encodeKey(me)]: true, [encodeKey(partner)]: true },
    live: { rev: 0, devices: { [uid]: { person: encodeKey(me) } } },
    photoBytes: 0,
  };
  await request("PUT", "space", { body: space }).catch((err) => {
    nullIfRefused(err);
    throw taken();
  });
  return id;
}

/** 아직 쓰지 않은 코드가 있으면 그 코드를 받는다. renew면 그 코드를 버리고 새로 만든다. */
export async function createInvite(id: string, renew = false): Promise<string> {
  const person = encodeKey(id);
  const invites = (await read<Record<string, Invite>>("invites")) ?? {};
  const earlier = Object.entries(invites).filter(([, i]) => i.person === person);
  const isFresh = ({ at = Infinity }: Invite) => at + DAY_MS - HOUR_MS > Date.now();
  const usable = earlier.find(([, i]) => !i.usedBy && isFresh(i));
  if (usable && !renew) return usable[0];

  const code = randomCode();
  await mustUpdate({
    ...Object.fromEntries(earlier.map(([old]) => [`invites/${old}`, null])),
    [`invites/${code}`]: { person, at: SERVER_TIME },
  });
  return code;
}

/** 초대 코드로 이 기기를 연결한다. */
export async function joinCouple(
  input: string
): Promise<{ coupleId: string; person: string }> {
  const code = input.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (!code) throw badCode();
  const uid = await signIn();
  const invite = await read<Invite>(`invites/${code}`).catch((err) => {
    nullIfRefused(err);
    throw notReady();
  });
  if (!invite) throw badCode();
  const { person } = invite;
  const isJoined = await update({
    [`live/devices/${uid}`]: { person, code },
    [`invites/${code}/usedBy`]: uid,
  });
  if (!isJoined) {
    const device = await read<Device>(`live/devices/${uid}`).catch(nullIfRefused);
    throw device && device.person !== person ? sameDevice() : badCode();
  }
  const coupleId = await read<string>("id");
  if (!coupleId) throw lost();
  return { coupleId, person: decodeKey(person) };
}

/** 그 사람의 기기를 이 기기만 빼고 모두 끊는다. */
export async function removeDevices(person: string): Promise<void> {
  const uid = await signIn();
  const devices = (await read<Record<string, Device>>("live/devices")) ?? {};
  const theirs = Object.keys(devices).filter(
    (id) => id !== uid && devices[id].person === encodeKey(person)
  );
  await mustUpdate({
    ...Object.fromEntries(theirs.map((id) => [`live/devices/${id}`, null])),
    // 끊은 기기가 남은 코드로 다시 들어오지 못하게 한다.
    invites: null,
  });
}

async function leave(uid: string): Promise<void> {
  /** 이 기기 말고도 연결된 기기가 있는지. 이미 끊어져 있으면 null */
  const hasOthers = async () => {
    const devices = await read<Record<string, Device>>("live/devices").catch(
      nullIfRefused
    );
    return devices && Object.keys(devices).some((id) => id !== uid);
  };
  const removeMine = () => update({ [`live/devices/${uid}`]: null });

  const others = await hasOthers();
  if (others === null) return;
  // 다른 기기도 동시에 끊어 이 기기만 남으면 서버가 거절한다. 그때는 마지막 기기로서 지운다.
  if (others && (await removeMine())) return;

  // 지우는 사이에 새 기기가 들어오지 않게 초대 코드부터 없앤다.
  await update({ invites: null });
  if (await hasOthers()) {
    await removeMine();
    return;
  }
  await request("DELETE", "space", {
    query: { writeSizeLimit: "unlimited" },
    timeout: DELETE_TIMEOUT_MS,
  });
}

/** 이 기기의 연결을 끊는다. 마지막 기기라면 서버의 기록과 사진도 지운다. */
export async function leaveCouple(): Promise<void> {
  await leave(await signIn());
  await clearSession();
}

// ----------------------------------------------------------------------------
// 사진
// ----------------------------------------------------------------------------

const PHOTO_TIMEOUT_MS = 120_000;
/** 서버의 규칙과 같은 한도. 글로 바꾸기 전으로 치면 약 5MB다. */
const MAX_PHOTO_CHARS = 7_000_000;

const photoPath = (key: string) => `photos/${encodeKey(key)}`;

/** 거절은 연결이 끊어졌다는 뜻이지만, 그것은 기록을 맞출 때(sync) 알린다. */
function offlineIfRefused(err: unknown): never {
  nullIfRefused(err);
  throw offline();
}

/** 서버가 그 사진을 가지고 있게 되면 끝난다. */
export async function uploadPhoto(key: string, photo: string): Promise<void> {
  // 너무 크거나 사진이 아닌 파일은 서버가 받지 않는다. 기록이라도 전한다.
  if (!photo.startsWith("data:image/") || photo.length > MAX_PHOTO_CHARS) return;
  const isSent = await update(
    {
      [photoPath(key)]: { size: photo.length, data: photo },
      photoBytes: increaseBy(photo.length),
    },
    PHOTO_TIMEOUT_MS
  );
  if (isSent) return;
  // 응답이 끊겨 다시 보냈다면 이미 올라가 있다.
  const size = await read(`${photoPath(key)}/size`).catch(offlineIfRefused);
  if (!size) throw photosFull();
}

/** 서버에 없는 사진이면 null */
export const downloadPhoto = (key: string): Promise<string | null> =>
  read<string>(`${photoPath(key)}/data`, {}, PHOTO_TIMEOUT_MS).catch(
    offlineIfRefused
  );

export async function deletePhotos(keys: string[]): Promise<void> {
  for (const key of keys) {
    const size = await read<number>(`${photoPath(key)}/size`).catch(
      offlineIfRefused
    );
    if (!size) continue;
    const change = { [photoPath(key)]: null, photoBytes: increaseBy(-size) };
    if (!(await update(change))) throw offline();
  }
}

// ----------------------------------------------------------------------------
// 실시간 알림
// ----------------------------------------------------------------------------

export interface Channel {
  /** 알림이 이어져 있는지 */
  isLive: () => boolean;
  stop: () => void;
}

/** 다른 기기가 기록을 저장할 때마다 새 번호를 알려 준다. */
export async function listen(on: {
  /** 막 이어졌거나, 연결된 기기가 바뀌었다. */
  onLive: () => void;
  onRevision: (rev: number) => void;
  /** 끊어졌다. 다시 이으려면 새로 불러야 한다. */
  onClose: () => void;
}): Promise<Channel> {
  const source = await openStream("space/live");
  const onEvent = ({ data }: MessageEvent<string>) => {
    // {"path": "/rev", "data": 7} 또는 {"path": "/", "data": {"rev": 7, "devices/…": …}}
    const { path, data: value } = JSON.parse(data);
    const changes: Record<string, unknown> =
      path === "/" ? (value ?? {}) : { [path.slice(1)]: value };
    if (typeof changes.rev === "number") on.onRevision(changes.rev);
    if (Object.keys(changes).some((key) => key.startsWith("devices"))) {
      on.onLive();
    }
  };
  source.addEventListener("put", onEvent);
  source.addEventListener("patch", onEvent);
  // 로그인이 만료됐거나(한 시간마다) 이 기기의 연결이 끊어졌다. 바로 확인하면서 다시 잇는다.
  for (const name of ["auth_revoked", "cancel"]) {
    source.addEventListener(name, () => {
      source.close();
      on.onClose();
      on.onLive();
    });
  }
  // 인터넷이 끊긴 것은 브라우저가 다시 잇는다. 서버가 거절하면 포기하고 닫힌다.
  source.onerror = () => {
    if (source.readyState === EventSource.CLOSED) on.onClose();
  };
  return {
    isLive: () => source.readyState === EventSource.OPEN,
    stop: () => source.close(),
  };
}
