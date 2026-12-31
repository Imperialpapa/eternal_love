import type { AppState } from "@/types/domain";

// 사진까지 담으면 localStorage 한도(약 5MB)를 금방 넘으므로 IndexedDB에 저장한다.
const DB_NAME = "our-days";
const APP_STORE = "app";
// 사진은 따로 둔다. 기록과 한 덩어리로 두면 할 일 하나를 체크해도 모든 사진을 다시 쓰게 된다.
const PHOTO_STORE = "photos";
const STATE_KEY = "state";
const SAVED_AT_KEY = "savedAt";
const LEGACY_STORAGE_KEY = "our_days_eternal_love_state_v1";

/** 저장된 기록에서 사진 자리에 적어 두는 표시. 뒤에 PHOTO_STORE의 키가 붙는다. */
const PHOTO_REF = "photo:";

let connection: Promise<IDBDatabase> | null = null;
/** 이 탭이 마지막으로 읽거나 쓴 저장본의 시각. 다른 탭이 저장했는지 비교할 때 쓴다. */
let knownSavedAt = 0;
/** 사진 → PHOTO_STORE의 키. 이미 저장한 사진을 다시 쓰지 않으려고 기억한다. */
let photoKeys = new Map<string, string>();

function openDb(): Promise<IDBDatabase> {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(APP_STORE);
      request.result.createObjectStore(PHOTO_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return connection;
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** work가 모두 저장되거나, 하나라도 실패하면 아무것도 저장되지 않는다. */
async function transact<T>(
  mode: IDBTransactionMode,
  work: (app: IDBObjectStore, photos: IDBObjectStore) => Promise<T>
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      const db = await openDb();
      const tx = db.transaction([APP_STORE, PHOTO_STORE], mode);
      const committed = new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      const value = work(
        tx.objectStore(APP_STORE),
        tx.objectStore(PHOTO_STORE)
      ).catch((err) => {
        tx.abort();
        throw err;
      });
      return (await Promise.all([value, committed]))[0];
    } catch (err) {
      // iOS는 오래 백그라운드에 있던 앱의 DB 연결을 끊는다. 한 번은 새로 연결해 본다.
      connection = null;
      if (attempt === 2) throw err;
    }
  }
}

function mapPhotos(
  state: AppState,
  convert: (photo: string) => string
): AppState {
  return {
    ...state,
    memories: state.memories.map((memory) => ({
      ...memory,
      photos: memory.photos.map(convert),
    })),
    messages: state.messages.map((message) =>
      message.attachmentUrl
        ? { ...message, attachmentUrl: convert(message.attachmentUrl) }
        : message
    ),
  };
}

/** 저장본을 읽는다. 저장한 적이 없으면 null, 읽지 못하면 예외를 던진다. */
export async function loadState(): Promise<unknown> {
  const saved = await transact("readonly", async (app, photoStore) => {
    const savedAt: number | undefined = await result(app.get(SAVED_AT_KEY));
    if (!savedAt) return null;
    const state: AppState = await result(app.get(STATE_KEY));

    const refs = new Set<string>();
    mapPhotos(state, (photo) => {
      if (photo.startsWith(PHOTO_REF)) refs.add(photo);
      return photo;
    });
    const photos = new Map<string, string>();
    await Promise.all(
      [...refs].map(async (ref) => {
        const photo = await result(photoStore.get(ref.slice(PHOTO_REF.length)));
        if (photo) photos.set(ref, photo);
      })
    );
    return { savedAt, state, photos };
  });

  if (saved) {
    const { savedAt, state, photos } = saved;
    knownSavedAt = savedAt;
    photoKeys = new Map(
      [...photos].map(([ref, photo]) => [photo, ref.slice(PHOTO_REF.length)])
    );
    return mapPhotos(state, (photo) => photos.get(photo) ?? photo);
  }
  // 예전 버전이 localStorage에 남긴 기록을 이어받는다.
  const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
  return legacy ? JSON.parse(legacy) : null;
}

async function writeState(state: AppState): Promise<void> {
  const keys = new Map<string, string>();
  const light = mapPhotos(state, (photo) => {
    if (!photo.startsWith("data:")) return photo;
    const key =
      photoKeys.get(photo) ??
      keys.get(photo) ??
      `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    keys.set(photo, key);
    return PHOTO_REF + key;
  });
  photoKeys = keys;

  const savedAt = Math.max(Date.now(), knownSavedAt + 1);
  knownSavedAt = savedAt;
  await transact("readwrite", async (app, photoStore) => {
    const used = new Set<IDBValidKey>(keys.values());
    const stored = new Set(await result(photoStore.getAllKeys()));
    for (const [photo, key] of keys) {
      if (!stored.has(key)) photoStore.put(photo, key);
    }
    for (const key of stored) {
      if (!used.has(key)) photoStore.delete(key);
    }
    app.put(light, STATE_KEY);
    app.put(savedAt, SAVED_AT_KEY);
  });
}

let pending: AppState | null = null;
let writing = false;

/**
 * 상태를 저장하고 결과를 알린다.
 * 저장하는 동안 들어온 변경은 마지막 것만 이어서 저장한다(슬라이더를 끌 때 등).
 */
export async function saveState(
  state: AppState,
  onResult: (ok: boolean) => void
): Promise<void> {
  pending = state;
  if (writing) return;
  writing = true;
  while (pending) {
    const next: AppState = pending;
    pending = null;
    try {
      await writeState(next);
      onResult(true);
    } catch {
      onResult(false);
    }
  }
  writing = false;
}

/** 다른 탭이나 설치된 앱에서 더 나중에 저장한 기록이 있는지 확인한다. */
export async function hasNewerState(): Promise<boolean> {
  if (writing) return false;
  const savedAt: number | undefined = await transact("readonly", (app) =>
    result(app.get(SAVED_AT_KEY))
  );
  return Boolean(savedAt && savedAt > knownSavedAt);
}

export async function clearState(): Promise<void> {
  await transact("readwrite", async (app, photoStore) => {
    app.clear();
    photoStore.clear();
  });
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  knownSavedAt = 0;
  photoKeys = new Map();
}
