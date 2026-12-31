import type { AppState, SyncState } from "@/types/domain";
import { plural, t } from "@/lib/language";
import {
  getMissingPhotoKeys,
  getPhoto,
  photoKeysIn,
  receivePhoto,
} from "@/lib/storage";
import {
  ServerError,
  deletePhotos,
  downloadPhoto,
  listen,
  sync,
  toServerError,
  uploadPhoto,
  type Channel,
} from "@/lib/sync/api";
import {
  applyRemote,
  collectChanges,
  isSame,
  photoKeysOf,
  recordKey,
  type Change,
} from "@/lib/sync/records";

/**
 * connecting: 처음 맞추는 중 / synced: 서버와 같음 / photos: 사진을 옮기는 중
 * offline: 서버에 닿지 못함 / lost: 서버에서 이 기기의 연결이 끊어짐
 * error: 사용자가 알아야 할 문제가 있음
 */
export interface SyncStatus {
  kind: "connecting" | "synced" | "photos" | "offline" | "lost" | "error";
  /** 화면에 덧붙일 설명. 보여 줄 때의 언어로 만든다. */
  describe?: () => string;
}

interface Host {
  getState: () => AppState;
  setState: (change: (prev: AppState) => AppState) => void;
  onStatus: (status: SyncStatus) => void;
}

export interface SyncEngine {
  /** 기록이 바뀌었을 때 부른다. 보낼 것이 있으면 잠시 모았다가 보낸다. */
  notifyChange: () => void;
  /** 지금 바로 서버와 맞춘다. */
  syncNow: () => void;
  stop: () => void;
}

const COLLECT_MS = 250;
const RETRY_MS = [2_000, 5_000, 15_000, 60_000];
/** 사진은 크므로, 서버가 받지 못할 때 휴대폰 데이터를 낭비하지 않게 더 뜸하게 다시 한다. */
const PHOTO_RETRY_MS = [5_000, 30_000, 120_000, 600_000];
const CHECK_MS = 10_000;
/** 새 기록 알림이 살아 있어도 가끔은 직접 확인한다. */
const LIVE_CHECK_MS = 60_000;
const MAX_BATCH = 200;
const MAX_BATCH_CHARS = 500_000;
const PHOTOS_AT_ONCE = 3;

/**
 * 이 기기와 서버의 기록을 계속 맞춘다. 창을 여러 개 열었어도 한 창에서만 돌려야 한다(store.tsx).
 * 기록은 한 번에 한 요청씩 주고받고, 사진은 따로 옮겨 큰 사진이 메시지를 막지 않게 한다.
 */
export function startEngine(host: Host): SyncEngine {
  const { coupleId } = host.getState().sync as SyncState;
  /** 서버에 있다고 확인한 사진 */
  const uploaded = new Set<string>();
  /** 서버에 없는 사진. 앱을 다시 열 때까지 다시 찾지 않는다. */
  const missing = new Set<string>();
  /** 서버가 저장하지 못한 기록. 내용을 고치면 다시 보낸다. */
  const unsendable = new Map<string, unknown>();

  let stopped = false;
  let running = false;
  /** 맞추는 동안 다시 맞춰 달라는 부탁을 받았는지 */
  let runAgain = false;
  let serverFull = false;
  let phoneFull = false;
  /** 사진을 옮기지 못한 까닭 */
  const photoProblems = new Map<"send" | "receive", ServerError>();
  let photosToReceive = 0;
  let failures = 0;
  /** 앱을 다시 보거나 인터넷이 이어질 때마다 커진다. 실패해서 쉬던 일도 바로 다시 한다. */
  let attempt = 0;
  let batchSize = MAX_BATCH;
  let lastCheck = 0;
  /** 다른 기기가 저장했다고 실시간으로 들은 번호와, 그중 확인을 시작한 번호 */
  let announced = 0;
  let checked = 0;
  let retryTimer = 0;
  let collectTimer = 0;
  let channel: Channel | null = null;

  const syncState = () => host.getState().sync;
  const cursor = () => syncState()?.cursor ?? 0;
  /** 기다리는 사이 연결을 끊었으면 늦게 온 응답을 버린다. */
  const isCurrent = () => !stopped && syncState()?.coupleId === coupleId;
  const isVisible = () => document.visibilityState === "visible";

  /** 기록이 많으면 세는 데 시간이 걸리므로, 상태가 바뀌었을 때만 다시 센다. */
  let counted: { state: AppState; changes: Change[] } | null = null;
  const unsentChanges = (): Change[] => {
    const state = host.getState();
    if (counted?.state !== state) {
      counted = { state, changes: collectChanges(state) };
    }
    return counted.changes;
  };

  const isUnsendable = ({ kind, id, data }: Change): boolean => {
    const key = recordKey(kind, id);
    return unsendable.has(key) && isSame(unsendable.get(key), data);
  };

  const photosToUpload = (change: Change): string[] => {
    const known = new Set(
      photoKeysOf(syncState()?.base[recordKey(change.kind, change.id)]),
    );
    return photoKeysOf(change.data).filter(
      (key) => !known.has(key) && !uploaded.has(key),
    );
  };

  /** 지금 보낼 수 있는 변경. 사진이 있는 기록은 사진을 먼저 올린 뒤에 보낸다. */
  const sendableChanges = (): Change[] =>
    unsentChanges().filter(
      (change) =>
        !isUnsendable(change) &&
        (!serverFull || !change.data) &&
        photosToUpload(change).length === 0,
    );

  const takeBatch = (changes: Change[]): Change[] => {
    let size = 0;
    const end = changes.findIndex((change, i) => {
      size += JSON.stringify(change).length;
      return i > 0 && (i >= batchSize || size > MAX_BATCH_CHARS);
    });
    return end < 0 ? changes : changes.slice(0, end);
  };

  /** 보낼 것과 받을 것이 모두 없어질 때까지 주고받는다. */
  async function exchange(): Promise<void> {
    let changes = sendableChanges();
    for (;;) {
      const since = cursor();
      const batch = takeBatch(changes);
      let more: boolean;
      try {
        const response = await sync(since, batch);
        if (!isCurrent()) return;
        // 기다리는 사이 다른 창의 저장본을 새로 읽었다면 이 응답은 맞지 않는다.
        const isFresh = cursor() === since;
        if (isFresh) {
          host.setState((prev) => applyRemote(prev, response, batch));
        }
        more = response.more || !isFresh;
        batchSize = Math.min(MAX_BATCH, batchSize * 2);
      } catch (err) {
        if (!(err instanceof ServerError)) throw err;
        if (err.kind === "badData" && batch.length > 0) {
          // 어느 기록이 문제인지 반씩 줄여 찾고, 그 기록만 빼고 보낸다.
          if (batch.length === 1) {
            unsendable.set(
              recordKey(batch[0].kind, batch[0].id),
              batch[0].data,
            );
          }
          batchSize = Math.max(1, Math.floor(batch.length / 2));
          more = true;
        } else if (err.kind === "full" && !serverFull) {
          serverFull = true;
          more = true;
        } else {
          throw err;
        }
      }
      changes = sendableChanges();
      if (!more && changes.length === 0) return;
    }
  }

  async function run(): Promise<void> {
    if (running || !isCurrent()) return;
    running = true;
    runAgain = false;
    serverFull = false;
    checked = announced;
    window.clearTimeout(retryTimer);
    try {
      await exchange();
      failures = 0;
      lastCheck = Date.now();
      report();
    } catch (err) {
      const { kind, describe } = toServerError(err);
      if (isCurrent()) {
        const known = kind === "offline" || kind === "lost";
        host.onStatus({ kind: known ? kind : "error", describe });
        if (kind !== "lost") {
          const wait = RETRY_MS[Math.min(failures, RETRY_MS.length - 1)];
          retryTimer = window.setTimeout(run, wait);
        }
      }
      failures += 1;
    } finally {
      running = false;
    }
    if (failures === 0) {
      moveTheRest();
      // 마무리하는 사이에 생긴 변경과 알림을 놓치지 않는다.
      const wasAnnounced = announced > checked && announced > cursor();
      runAgain ||= wasAnnounced || sendableChanges().length > 0;
    }
    if (runAgain) void run();
  }

  const currentStatus = (): SyncStatus => {
    if (serverFull) {
      return {
        kind: "error",
        describe: () =>
          t(
            "서버의 저장 공간이 가득 차서 새 기록을 보내지 못해요. 필요 없는 기록을 지워 주세요.",
            "The server is out of space, so new records can't be sent. Please delete some you don't need.",
          ),
      };
    }
    const unsent = unsentChanges();
    const stuck = unsent.filter(isUnsendable).length;
    if (stuck > 0) {
      return {
        kind: "error",
        describe: () =>
          t(
            `기록 ${stuck}개는 너무 커서 보내지 못했어요. 이 휴대폰에는 남아 있어요.`,
            `${plural(stuck, "record")} too big to send. Still saved on this phone.`,
          ),
      };
    }
    if (phoneFull) {
      return {
        kind: "error",
        describe: () =>
          t(
            "이 휴대폰의 저장 공간이 부족해서 상대방의 사진을 받지 못했어요. 공간을 비우고 앱을 다시 열어 주세요.",
            "This phone is out of space, so your partner's photos can't be saved. Free up some space and reopen the app.",
          ),
      };
    }
    for (const { describe } of photoProblems.values()) {
      return { kind: "error", describe };
    }
    const photosToSend = new Set(unsent.flatMap(photosToUpload)).size;
    const photosLeft = photosToSend + photosToReceive;
    if (photosLeft > 0) {
      return {
        kind: "photos",
        describe: () =>
          t(`사진 ${photosLeft}장 남음`, `${plural(photosLeft, "photo")} left`),
      };
    }
    return { kind: "synced" };
  };

  /** 서버에 닿지 못하고 있다면 그 상태를 그대로 둔다. */
  const report = () => {
    if (isCurrent() && failures === 0) host.onStatus(currentStatus());
  };

  /** 몇 장씩 함께 옮긴다. next는 다음에 옮길 사진을 고른다. */
  async function movePhotos(
    direction: "send" | "receive",
    next: () => string | undefined,
    move: (key: string) => Promise<void>,
  ): Promise<void> {
    let failed = false;
    await Promise.all(
      Array.from({ length: PHOTOS_AT_ONCE }, async () => {
        while (!failed && isCurrent()) {
          const key = next();
          if (!key) return;
          photoProblems.delete(direction);
          await move(key).catch((err) => {
            failed = true;
            // 인터넷이 끊긴 것은 기록을 맞출 때 알린다.
            const problem = toServerError(err);
            if (problem.kind !== "offline")
              photoProblems.set(direction, problem);
            report();
            throw err;
          });
          report();
        }
      }),
    );
  }

  /** 겹쳐 시작하지 않고, 실패하면 점점 길게 쉬었다가 다시 한다. */
  const oneAtATime = (work: () => Promise<void>) => {
    let active = false;
    /** 하는 동안 또 부탁을 받았는지 */
    let again = false;
    let failed = 0;
    let waitUntil = 0;
    let seenAttempt = attempt;
    return async () => {
      if (seenAttempt !== attempt) {
        seenAttempt = attempt;
        failed = 0;
        waitUntil = 0;
      }
      again = active;
      if (active || !isCurrent() || Date.now() < waitUntil) return;
      active = true;
      try {
        do {
          again = false;
          await work();
        } while (again && isCurrent());
        failed = 0;
      } catch {
        // 기록과 사진 표시는 그대로 남아 있어 다시 시도할 수 있다.
        const wait =
          PHOTO_RETRY_MS[Math.min(failed, PHOTO_RETRY_MS.length - 1)];
        waitUntil = Date.now() + wait;
        failed += 1;
      } finally {
        active = false;
      }
    };
  };

  const uploadPhotos = oneAtATime(async () => {
    const started = new Set<string>();
    await movePhotos(
      "send",
      () => {
        const waiting = unsentChanges()
          .flatMap(photosToUpload)
          .filter((key) => !started.has(key));
        // 키가 만든 시각으로 시작하므로, 방금 보낸 사진이 쌓인 사진보다 먼저 간다.
        const key = waiting.sort().at(-1);
        if (key) started.add(key);
        return key;
      },
      async (key) => {
        const photo = await getPhoto(key);
        if (photo) await uploadPhoto(coupleId, key, photo);
        uploaded.add(key);
        void run();
      },
    );
    if (!isCurrent()) return;

    // 지운 기록의 사진을 서버에서도 지운다. 예전 버전은 같은 사진을 여러 기록이 나눠 쓰게 했다.
    const orphans = syncState()?.orphans ?? [];
    if (orphans.length === 0) return;
    const used = photoKeysIn(host.getState());
    const unused = orphans.filter((key) => !used.has(key));
    if (unused.length > 0) await deletePhotos(coupleId, unused);
    if (!isCurrent()) return;
    host.setState((prev) => {
      const sync = prev.sync as SyncState;
      const left = sync.orphans.filter((key) => !orphans.includes(key));
      return { ...prev, sync: { ...sync, orphans: left } };
    });
  });

  const downloadPhotos = oneAtATime(async () => {
    while (isCurrent() && !phoneFull) {
      const wanted = (await getMissingPhotoKeys(host.getState()))
        .filter((key) => !missing.has(key))
        .sort();
      photosToReceive = wanted.length;
      report();
      if (wanted.length === 0) return;
      // 최근 사진부터 받는다.
      await movePhotos(
        "receive",
        () => wanted.pop(),
        async (key) => {
          const photo = await downloadPhoto(coupleId, key);
          if (!isCurrent()) return;
          if (!photo) missing.add(key);
          else {
            await receivePhoto(key, photo).catch((err) => {
              // 저장하지 못할 사진을 계속 다시 받지 않는다.
              phoneFull = true;
              throw err;
            });
          }
          photosToReceive -= 1;
        },
      );
    }
  });

  const openChannel = oneAtATime(async () => {
    if (channel) return;
    const opened = await listen(coupleId, {
      // 알림이 끊겼던 동안의 변경은 알려 주지 않으므로 이어질 때마다 확인한다.
      onLive: () => void run(),
      onRevision: (rev) => {
        announced = Math.max(announced, rev);
        if (announced > cursor()) void run();
      },
    });
    if (isCurrent()) channel = opened;
    else opened.stop();
  });

  /** 기록을 맞춘 뒤에 하는 일 */
  const moveTheRest = () => {
    void uploadPhotos();
    void downloadPhotos();
    void openChannel();
  };

  const checkTimer = window.setInterval(() => {
    if (!isVisible() || failures > 0) return;
    moveTheRest();
    const wait = channel?.isLive() ? LIVE_CHECK_MS : CHECK_MS;
    if (Date.now() - lastCheck >= wait) void run();
  }, CHECK_MS);

  const syncNow = () => {
    attempt += 1;
    failures = 0;
    if (running) runAgain = true;
    else void run();
  };
  // 화면을 닫을 때 아직 보내지 못한 것이 있으면 바로 보낸다.
  const onVisibilityChange = () => {
    if (!isVisible() && sendableChanges().length > 0) syncNow();
  };
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("online", syncNow);
  void run();

  return {
    notifyChange: () => {
      if (running || unsentChanges().length === 0) return;
      window.clearTimeout(collectTimer);
      collectTimer = window.setTimeout(() => {
        void uploadPhotos();
        if (sendableChanges().length > 0) void run();
      }, COLLECT_MS);
    },
    syncNow,
    stop: () => {
      stopped = true;
      window.clearTimeout(retryTimer);
      window.clearTimeout(collectTimer);
      window.clearInterval(checkTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", syncNow);
      channel?.stop();
    },
  };
}
