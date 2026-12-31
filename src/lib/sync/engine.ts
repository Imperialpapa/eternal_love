import type { AppState, SyncState } from "@/types/domain";
import {
  getPhoto,
  getStoredPhotoKeys,
  photoKeysIn,
  receivePhoto,
} from "@/lib/storage";
import {
  ServerError,
  deletePhotos,
  downloadPhoto,
  listen,
  sync,
  uploadPhoto,
  type Channel,
} from "@/lib/sync/api";
import {
  applyRemote,
  collectChanges,
  photoKeysOf,
  recordKey,
  type Change,
} from "@/lib/sync/records";

/**
 * connecting: 처음 맞추는 중 / synced: 서버와 같음 / offline: 서버에 닿지 못함
 * lost: 서버에서 이 기기의 연결이 끊어짐 / error: 서버가 거절함
 */
export interface SyncStatus {
  kind: "connecting" | "synced" | "offline" | "lost" | "error";
  message?: string;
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
const CHECK_MS = 10_000;
/** 새 기록 알림이 살아 있어도 가끔은 직접 확인한다. */
const LIVE_CHECK_MS = 60_000;
const MAX_BATCH = 200;
const MAX_BATCH_CHARS = 500_000;
const PHOTOS_AT_ONCE = 3;

/**
 * 이 기기와 서버의 기록을 계속 맞춘다.
 * 기록은 한 번에 한 요청씩 주고받고, 사진은 따로 옮겨 큰 사진이 메시지를 막지 않게 한다.
 */
export function startSync(host: Host): SyncEngine {
  const { coupleId } = host.getState().sync as SyncState;
  /** 서버에 있다고 확인한 사진 */
  const uploaded = new Set<string>();
  /** 서버에 없는 사진. 앱을 다시 열 때까지 다시 찾지 않는다. */
  const missing = new Set<string>();
  /** 서버가 저장하지 못한 기록. 내용을 고치면 다시 보낸다. */
  const unsendable = new Map<string, unknown>();

  let stopped = false;
  let running = false;
  let serverFull = false;
  let failures = 0;
  let batchSize = MAX_BATCH;
  let lastCheck = 0;
  /** 다른 기기가 저장했다고 실시간으로 들은 번호와, 그중 확인을 시작한 번호 */
  let announced = 0;
  let checked = 0;
  let timer = 0;
  let channel: Channel | null = null;

  const syncState = () => host.getState().sync;
  const cursor = () => syncState()?.cursor ?? 0;
  /** 기다리는 사이 연결을 끊었으면 늦게 온 응답을 버린다. */
  const isCurrent = () => !stopped && syncState()?.coupleId === coupleId;

  const photosToUpload = (change: Change): string[] => {
    const known = new Set(
      photoKeysOf(syncState()?.base[recordKey(change.kind, change.id)])
    );
    return photoKeysOf(change.data).filter(
      (key) => !known.has(key) && !uploaded.has(key)
    );
  };

  /** 지금 보낼 수 있는 변경. 사진이 있는 기록은 사진을 먼저 올린 뒤에 보낸다. */
  const sendableChanges = (): Change[] =>
    collectChanges(host.getState()).filter(
      (change) =>
        unsendable.get(recordKey(change.kind, change.id)) !== change.data &&
        (!serverFull || !change.data) &&
        photosToUpload(change).length === 0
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
            unsendable.set(recordKey(batch[0].kind, batch[0].id), batch[0].data);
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
    serverFull = false;
    checked = announced;
    window.clearTimeout(timer);
    try {
      await exchange();
      failures = 0;
      lastCheck = Date.now();
    } catch (err) {
      if (!isCurrent()) return;
      const { kind, message } =
        err instanceof ServerError
          ? err
          : new ServerError("refused", `동기화하지 못했어요. (${String(err)})`);
      host.onStatus({
        kind: kind === "offline" || kind === "lost" ? kind : "error",
        message,
      });
      timer = window.setTimeout(run, RETRY_MS[Math.min(failures, RETRY_MS.length - 1)]);
      failures += 1;
      return;
    } finally {
      running = false;
    }
    if (!isCurrent()) return;
    host.onStatus(describeSuccess());
    void uploadPhotos();
    void downloadPhotos();
    void openChannel();
    // 마무리하는 사이에 생긴 변경과 알림을 놓치지 않는다.
    const wasAnnounced = announced > checked && announced > cursor();
    if (wasAnnounced || sendableChanges().length > 0) void run();
  }

  const describeSuccess = (): SyncStatus => {
    if (serverFull) {
      return {
        kind: "error",
        message:
          "서버의 저장 공간이 가득 차서 새 기록을 보내지 못해요. 필요 없는 기록을 지워 주세요.",
      };
    }
    if (unsendable.size > 0) {
      return {
        kind: "error",
        message: `기록 ${unsendable.size}개는 너무 커서 보내지 못했어요. 이 휴대폰에는 남아 있어요.`,
      };
    }
    return { kind: "synced" };
  };

  /** 여러 장을 조금씩 나눠 옮긴다. */
  async function eachPhoto(
    keys: string[],
    move: (key: string) => Promise<void>
  ): Promise<void> {
    const queue = [...keys];
    await Promise.all(
      Array.from({ length: PHOTOS_AT_ONCE }, async () => {
        for (let key = queue.shift(); key && isCurrent(); key = queue.shift()) {
          await move(key);
        }
      })
    );
  }

  /** 이미 돌고 있으면 겹쳐 시작하지 않는다. 실패하면 다음 확인 때 이어서 한다. */
  const oneAtATime = (work: () => Promise<void>) => {
    let active = false;
    return async () => {
      if (active || !isCurrent()) return;
      active = true;
      try {
        await work();
      } catch {
        // 기록과 사진 표시는 그대로 남아 있어 다시 시도할 수 있다.
      } finally {
        active = false;
      }
    };
  };

  const uploadPhotos = oneAtATime(async () => {
    // 아직 보내지 못한 기록의 사진을 기록 하나씩 올린다.
    for (;;) {
      const waiting = collectChanges(host.getState())
        .map(photosToUpload)
        .find((keys) => keys.length > 0);
      if (!waiting) break;
      await eachPhoto(waiting, async (key) => {
        const photo = await getPhoto(key);
        if (photo) await uploadPhoto(coupleId, key, photo);
        uploaded.add(key);
      });
      if (!isCurrent()) return;
      void run();
    }

    // 지운 기록의 사진을 서버에서도 지운다.
    const orphans = syncState()?.orphans ?? [];
    if (orphans.length === 0) return;
    await deletePhotos(coupleId, orphans);
    if (!isCurrent()) return;
    host.setState((prev) => {
      const sync = prev.sync as SyncState;
      const left = sync.orphans.filter((key) => !orphans.includes(key));
      return { ...prev, sync: { ...sync, orphans: left } };
    });
  });

  const downloadPhotos = oneAtATime(async () => {
    const stored = await getStoredPhotoKeys();
    const wanted = [...photoKeysIn(host.getState())].filter(
      (key) => !stored.has(key) && !missing.has(key)
    );
    await eachPhoto(wanted, async (key) => {
      const photo = await downloadPhoto(coupleId, key);
      if (photo) await receivePhoto(key, photo);
      else missing.add(key);
    });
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

  const check = () => {
    if (document.visibilityState !== "visible" || failures > 0) return;
    const wait = channel?.isLive() ? LIVE_CHECK_MS : CHECK_MS;
    if (Date.now() - lastCheck >= wait) void run();
  };
  const checkTimer = window.setInterval(check, CHECK_MS);

  const syncNow = () => {
    failures = 0;
    void run();
  };
  // 다시 열면 바로 받고, 닫을 때는 아직 보내지 못한 것이 있으면 바로 보낸다.
  const onVisibilityChange = () => {
    if (
      document.visibilityState === "visible" ||
      sendableChanges().length > 0
    ) {
      syncNow();
    }
  };
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("online", syncNow);
  void run();

  return {
    notifyChange: () => {
      if (running || collectChanges(host.getState()).length === 0) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void uploadPhotos();
        if (sendableChanges().length > 0) void run();
      }, COLLECT_MS);
    },
    syncNow,
    stop: () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearInterval(checkTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", syncNow);
      channel?.stop();
    },
  };
}
