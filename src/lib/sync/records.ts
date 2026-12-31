import type { AppState, SyncRecord, SyncState } from "@/types/domain";
import { LIST_KEYS, createEmptyState } from "@/lib/initial-state";
import { photoKey } from "@/lib/photo-ref";

/**
 * 앱 상태를 서버와 주고받는 "기록 한 건" 단위로 다룬다.
 * 여기 있는 함수는 모두 순수 함수다. 보내고 받는 순서는 engine.ts가 맡는다.
 */

export interface Change {
  kind: string;
  id: string;
  /** null이면 지운 기록 */
  data: SyncRecord | null;
}

export interface SyncResponse {
  rev: number;
  /** 한 번에 다 오지 못해 더 받아야 하는지 */
  more: boolean;
  records: Change[];
  /** 상대방의 기록이라 서버가 받아 주지 않은 변경 */
  rejected: { kind: string; id: string }[];
  devices: Record<string, number>;
}

const COUPLE = "couple";
const KINDS = [COUPLE, "users", ...LIST_KEYS];
const OLDEST_FIRST = new Set(["answers", "anniversaries", "messages", "events"]);
/** 기록에서 사람을 가리키는 항목 */
const PERSON_FIELDS = [
  "userId",
  "authorId",
  "senderId",
  "ownerId",
  "proposedBy",
  "approvedBy",
  "payerId",
  "assigneeId",
  "recipientId",
];

export const recordKey = (kind: string, id: string) => `${kind}/${id}`;

/** '나만 보기' 기록은 서버로 보내지 않는다. */
const isPrivate = (record: SyncRecord) => record.visibility === "private";

function listOf(state: AppState, kind: string): SyncRecord[] {
  if (kind === COUPLE) return [{ ...state.couple, id: COUPLE }];
  return state[kind as (typeof LIST_KEYS)[number]] as unknown as SyncRecord[];
}

/** PostgreSQL이 받지 못하는 글자(NUL, 반으로 잘린 이모지)를 뺀다. */
const cleanText = (text: string) =>
  text.replace(
    /\0|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,
    ""
  );

export function toJson(value: unknown): string {
  return JSON.stringify(value, (_, v) => (typeof v === "string" ? cleanText(v) : v));
}

/** JSON에 담기지 않는 값(undefined, NaN)은 null이나 없는 항목이 된다. */
const isEmpty = (value: unknown) => value == null || Number.isNaN(value);

/** 서버를 거쳐 온 값과 비교한다. JSON으로 바꾸면 같아지는 값은 같은 것으로 본다. */
export function isSame(a: unknown, b: unknown): boolean {
  if (a === b || (isEmpty(a) && isEmpty(b))) return true;
  if (typeof a === "string" && typeof b === "string") {
    return cleanText(a) === cleanText(b);
  }
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  return [...new Set([...Object.keys(left), ...Object.keys(right)])].every((key) =>
    isSame(left[key], right[key])
  );
}

export function photoKeysOf(record: SyncRecord | undefined | null): string[] {
  if (!record) return [];
  const photos = Array.isArray(record.photos) ? record.photos : [];
  return [...photos, record.attachmentUrl].flatMap((p) => photoKey(p) ?? []);
}

/** 서버와 다른 기록을 모은다. 이름과 만난 날처럼 먼저 필요한 것이 앞에 온다. */
export function collectChanges(state: AppState): Change[] {
  const base = state.sync?.base;
  if (!base) return [];
  const changes: Change[] = [];
  const present = new Set<string>();
  for (const kind of KINDS) {
    for (const record of listOf(state, kind)) {
      const key = recordKey(kind, record.id);
      if (isPrivate(record) || present.has(key)) continue;
      present.add(key);
      if (!isSame(record, base[key])) {
        changes.push({ kind, id: record.id, data: record });
      }
    }
  }
  for (const key of Object.keys(base)) {
    if (present.has(key)) continue;
    const slash = key.indexOf("/");
    changes.push({ kind: key.slice(0, slash), id: key.slice(slash + 1), data: null });
  }
  return changes;
}

type Item = { id?: unknown };
const isItemList = (value: unknown): value is Item[] =>
  Array.isArray(value) && value.every((v) => typeof v === "object" && v && "id" in v);

/** 체크리스트처럼 id가 있는 목록은 항목마다 합친다. */
function mergeItems(base: Item[], mine: Item[], theirs: Item[]): Item[] {
  const find = (list: Item[], id: unknown) =>
    list.find((item) => item.id === id) as SyncRecord | undefined;
  const ids = new Set([...theirs, ...mine].map((item) => item.id));
  return [...ids].flatMap(
    (id) => merge(find(base, id), find(mine, id), find(theirs, id)) ?? []
  );
}

/**
 * 마지막으로 맞춘 내용(base)을 기준으로 내 변경과 상대방의 변경을 합친다.
 * 서로 다른 항목을 고쳤으면 둘 다 남고, 같은 항목이면 내 것이 남는다.
 * 어느 한쪽이라도 지웠으면 지운다.
 */
function merge(
  base: SyncRecord | undefined,
  mine: SyncRecord | undefined,
  theirs: SyncRecord | undefined | null
): SyncRecord | null {
  if (!theirs) return base || !mine ? null : mine;
  if (!mine) return base ? null : theirs;
  if (!base || isSame(mine, base)) return theirs;

  const merged: SyncRecord = { ...theirs };
  for (const field of new Set([...Object.keys(base), ...Object.keys(mine)])) {
    const [before, my, their] = [base[field], mine[field], theirs[field]];
    if (isSame(my, before)) continue;
    merged[field] =
      isItemList(before) && isItemList(my) && isItemList(their)
        ? mergeItems(before, my, their)
        : my;
  }
  return isSame(merged, theirs) ? theirs : merged;
}

/** 기록을 만든 시각. 대부분 id에 들어 있다(store.tsx의 makeId). */
export function createdTime(record: {
  id: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  date?: unknown;
}): number {
  const fromId = /-(\d{13})-/.exec(record.id)?.[1];
  if (fromId) return Number(fromId);
  const written = record.createdAt ?? record.updatedAt ?? record.date;
  return (typeof written === "string" && Date.parse(written)) || 0;
}

/** 두 휴대폰에서 같은 순서로 보이도록 만든 시각으로 줄을 세운다. */
function sortRecords(kind: string, records: SyncRecord[]): SyncRecord[] {
  const direction = OLDEST_FIRST.has(kind) ? 1 : -1;
  return [...records].sort(
    (a, b) =>
      direction * (createdTime(a) - createdTime(b)) || (a.id < b.id ? -1 : 1)
  );
}

function withRecords(
  state: AppState,
  kind: string,
  records: SyncRecord[]
): AppState {
  if (kind !== COUPLE) return { ...state, [kind]: records };
  const [couple] = records;
  return couple
    ? { ...state, couple: { ...state.couple, ...couple, id: state.couple.id } }
    : state;
}

/**
 * 서버의 응답을 합친 새 상태를 만든다. 새로운 것이 없으면 받은 상태를 그대로 돌려준다.
 * sent는 이 응답을 받으려고 보낸 변경이다. 보내는 사이에 또 고친 것과 구별하는 데 쓴다.
 */
export function applyRemote(
  state: AppState,
  response: SyncResponse,
  sent: Change[] = []
): AppState {
  const sync = state.sync as SyncState;
  if (
    response.rev === sync.cursor &&
    response.rejected.length === 0 &&
    isSame(response.devices, sync.devices)
  ) {
    return state;
  }
  const base = { ...sync.base };
  const orphans = new Set(sync.orphans);
  const sentByKey = new Map(sent.map((c) => [recordKey(c.kind, c.id), c.data]));
  // 서버가 거절한 변경은 서버에 있는 내용으로 되돌린다.
  const refused = new Set(
    response.rejected.map((r) => recordKey(r.kind, r.id))
  );
  const incoming = new Map<string, Change[]>();
  for (const change of [
    ...response.rejected.map((r) => ({
      ...r,
      data: base[recordKey(r.kind, r.id)] ?? null,
    })),
    // 새 버전의 앱이 만든, 이 버전이 모르는 종류는 건너뛴다.
    ...response.records.filter((r) => KINDS.includes(r.kind)),
  ]) {
    incoming.set(change.kind, [...(incoming.get(change.kind) ?? []), change]);
  }
  let next = state;

  for (const [kind, changes] of incoming) {
    const records = new Map(listOf(next, kind).map((r) => [r.id, r]));
    let added = false;
    for (const { id, data } of changes) {
      const key = recordKey(kind, id);
      const local = records.get(id);
      const sentData = sentByKey.get(key);
      const accepted = sentByKey.has(key) && isSame(sentData, data);

      if (accepted && !data) photoKeysOf(base[key]).forEach((p) => orphans.add(p));
      // 서버가 받아들인 내용이 새 기준이다. 보내는 사이에 고친 것만 내 변경으로 남는다.
      const before = refused.has(key)
        ? local
        : accepted
          ? (sentData ?? undefined)
          : base[key];
      if (data) base[key] = data;
      else delete base[key];

      if (local && isPrivate(local)) continue;
      const merged = merge(before, local, data);
      if (merged) {
        added ||= !local;
        records.set(id, merged);
      } else {
        records.delete(id);
      }
    }
    const list = [...records.values()];
    next = withRecords(
      next,
      kind,
      added && kind !== "users" ? sortRecords(kind, list) : list
    );
  }

  return {
    ...next,
    sync: {
      ...sync,
      base,
      cursor: response.rev,
      devices: response.devices,
      orphans: [...orphans],
    },
  };
}

/** 새 공간에 연결한 직후의 상태. 모든 기록이 '아직 보내지 않은 변경'이 된다. */
export function withSync(state: AppState, coupleId: string): AppState {
  return {
    ...state,
    sync: { coupleId, cursor: 0, base: {}, devices: {}, orphans: [] },
  };
}

/** 연결을 끊은 상태. 내용을 끝내 받지 못한 상대방의 답변은 뺀다. */
export function withoutSync({ sync: _, ...state }: AppState): AppState {
  return { ...state, answers: state.answers.filter((a) => !a.hidden) };
}

/** 아직 서버에 닿지 않은 기록인지. 연결하지 않았으면 언제나 false. */
export const isUnsent = (state: AppState, kind: string, id: string) =>
  Boolean(state.sync && !state.sync.base[recordKey(kind, id)]);

/** 상대방의 공간에 들어갈 때, 서버에서 받은 기록만으로 상태를 만든다. */
export function stateFromServer(
  coupleId: string,
  person: string,
  responses: SyncResponse[]
): AppState | null {
  const blank = createEmptyState({ myName: "", partnerName: "", startedAt: "" });
  let state = withSync(
    { ...blank, anniversaries: [], users: [] as unknown as AppState["users"] },
    coupleId
  );
  for (const response of responses) state = applyRemote(state, response);
  const users = [...state.users].sort((a, b) => (a.id < b.id ? -1 : 1));
  if (users.length !== 2 || !users.some((u) => u.id === person)) return null;
  if (!state.couple.startedAt) return null;
  return { ...state, users: users as AppState["users"], currentUserId: person };
}

/** 한 사람이 하루에 하나만 남기는 기록은 id가 달라도 같은 자리다. */
function slotOf(kind: string, record: SyncRecord): string {
  if (kind === "answers") return `${record.userId}/${record.questionId}`;
  if (kind === "moods") return `${record.userId}/${record.date}`;
  return record.id;
}

/**
 * 이 휴대폰에서 따로 쓰던 기록을 상대방의 공간(shared)에 더한다.
 * 두 휴대폰 모두 자신을 user-a로 저장했으므로 사람 id를 공간에 맞게 바꾼다.
 */
export function addLocalRecords(shared: AppState, local: AppState): AppState {
  const person = shared.currentUserId;
  const other = shared.users.find((u) => u.id !== person)?.id ?? person;
  const rename = (id: unknown) =>
    id === local.currentUserId
      ? person
      : local.users.some((u) => u.id === id)
        ? other
        : id;

  // 같은 날 서로 다른 질문을 받았다면, 내 답변이 상대방의 질문에 붙지 않게 따로 둔다.
  const prompts = new Map(shared.questions.map((q) => [q.id, q.prompt]));
  const moved = new Map(
    local.questions
      .filter((q) => prompts.has(q.id) && prompts.get(q.id) !== q.prompt)
      .map((q) => [q.id, `${q.id}-${person}`])
  );
  const answered = new Set(local.answers.map((a) => a.questionId));

  let next = shared;
  for (const kind of LIST_KEYS) {
    const records = listOf(shared, kind);
    const ids = new Set(records.map((r) => r.id));
    const slots = new Set(records.map((r) => slotOf(kind, r)));
    const extra = listOf(local, kind)
      .map((record) => {
        const renamed = { ...record };
        for (const field of PERSON_FIELDS) {
          if (field in renamed) renamed[field] = rename(renamed[field]);
        }
        if (kind === "questions" && answered.has(record.id)) {
          renamed.id = moved.get(record.id) ?? record.id;
        }
        if (kind === "answers") {
          const question = record.questionId as string;
          renamed.questionId = moved.get(question) ?? question;
        }
        return renamed;
      })
      .filter((r) => !ids.has(r.id) && !slots.has(slotOf(kind, r)));
    if (extra.length > 0) {
      next = withRecords(next, kind, sortRecords(kind, [...records, ...extra]));
    }
  }

  // 내 프로필은 상대방이 대신 적어 둔 것보다 내가 쓰던 것이 맞다.
  const me = local.users.find((u) => u.id === local.currentUserId);
  return {
    ...next,
    users: next.users.map((u) =>
      u.id === person && me ? { ...me, id: person } : u
    ) as AppState["users"],
  };
}
