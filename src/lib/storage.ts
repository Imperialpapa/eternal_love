import type { AppState } from "@/types/domain";
import { photoKey, toPhotoRef } from "@/lib/photo-ref";

// 사진까지 담으면 localStorage 한도(약 5MB)를 금방 넘으므로 IndexedDB에 저장한다.
const DB_NAME = "our-days";
const APP_STORE = "app";
// 사진은 따로 둔다. 기록에는 "photo:키"만 적고, 화면에 보일 때 하나씩 읽는다.
const PHOTO_STORE = "photos";
const STATE_KEY = "state";
const SAVED_AT_KEY = "savedAt";
const LEGACY_STORAGE_KEY = "our_days_eternal_love_state_v1";

let connection: Promise<IDBDatabase> | null = null;
/** 이 탭이 마지막으로 읽거나 쓴 저장본의 시각. 다른 탭이 저장했는지 비교할 때 쓴다. */
let knownSavedAt = 0;
/** 기록에 넣었지만 아직 저장하지 않은 사진. 그 기록을 저장할 때 함께 저장한다. */
const unsavedPhotos = new Map<string, string>();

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

/** 바뀐 사진이 없으면 받은 상태를 그대로 돌려준다. */
function mapPhotos(
  state: AppState,
  convert: (photo: string) => string
): AppState {
  let changed = false;
  const track = (photo: string) => {
    const converted = convert(photo);
    changed ||= converted !== photo;
    return converted;
  };
  const mapped = {
    ...state,
    memories: state.memories.map((memory) => ({
      ...memory,
      photos: memory.photos.map(track),
    })),
    messages: state.messages.map((message) =>
      message.attachmentUrl
        ? { ...message, attachmentUrl: track(message.attachmentUrl) }
        : message
    ),
  };
  return changed ? mapped : state;
}

/** 기록에 적힌 사진의 키를 모두 모은다. */
export function photoKeysIn(state: AppState): Set<string> {
  const keys = new Set<string>();
  mapPhotos(state, (photo) => {
    const key = photoKey(photo);
    if (key) keys.add(key);
    return photo;
  });
  return keys;
}

/** 사진을 맡기고, 기록에 적을 표시를 받는다. */
export function addPhoto(photo: string): string {
  const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  unsavedPhotos.set(key, photo);
  return toPhotoRef(key);
}

/** 기록에 그대로 들어 있는 사진을 떼어 표시로 바꾼다. */
export function detachPhotos(state: AppState): AppState {
  return mapPhotos(state, (photo) =>
    photo.startsWith("data:") ? addPhoto(photo) : photo
  );
}

/** 표시를 다시 사진으로 바꾼다. 백업 파일처럼 앱 밖으로 내보낼 때 쓴다. */
export async function attachPhotos(state: AppState): Promise<AppState> {
  const photos = new Map(unsavedPhotos);
  await transact("readonly", (_, photoStore) =>
    Promise.all(
      [...photoKeysIn(state)].map(async (key) => {
        const photo = await result(photoStore.get(key));
        if (photo) photos.set(key, photo);
      })
    )
  );
  return mapPhotos(state, (photo) => photos.get(photoKey(photo) ?? "") ?? photo);
}

export async function getPhoto(key: string): Promise<string | undefined> {
  return (
    unsavedPhotos.get(key) ??
    transact("readonly", (_, photoStore) => result(photoStore.get(key)))
  );
}

async function getStoredPhotoKeys(): Promise<Set<string>> {
  const stored = await transact("readonly", (_, photoStore) =>
    result(photoStore.getAllKeys())
  );
  return new Set([...unsavedPhotos.keys(), ...stored.map(String)]);
}

/** 기록에는 있지만 이 기기에 아직 도착하지 않은 사진의 키 */
export async function getMissingPhotoKeys(state: AppState): Promise<string[]> {
  const stored = await getStoredPhotoKeys();
  return [...photoKeysIn(state)].filter((key) => !stored.has(key));
}

const photoListeners = new Map<string, Set<() => void>>();

/** 다른 휴대폰에서 온 사진을 저장하고, 기다리던 화면에 알린다. */
export async function receivePhoto(key: string, photo: string): Promise<void> {
  await transact("readwrite", async (_, photoStore) => {
    photoStore.put(photo, key);
  });
  photoListeners.get(key)?.forEach((notify) => notify());
}

export function onPhotoReceived(key: string, notify: () => void): () => void {
  const listeners = photoListeners.get(key) ?? new Set();
  photoListeners.set(key, listeners.add(notify));
  return () => {
    listeners.delete(notify);
    if (listeners.size === 0) photoListeners.delete(key);
  };
}

/**
 * Supabase의 로그인 정보를 기록과 같은 곳에 둔다.
 * 기록을 지우면 로그인도 함께 지워진다.
 */
export const sessionStorage = {
  getItem: async (key: string): Promise<string | null> =>
    (await transact("readonly", (app) => result(app.get(key)))) ?? null,
  setItem: (key: string, value: string) =>
    transact("readwrite", async (app) => {
      app.put(value, key);
    }),
  removeItem: (key: string) =>
    transact("readwrite", async (app) => {
      app.delete(key);
    }),
};

/** 이 기기의 로그인을 지운다. 인터넷이 없어도 된다. */
export function clearSession(): Promise<void> {
  return transact("readwrite", async (app) => {
    for (const key of await result(app.getAllKeys())) {
      if (key !== STATE_KEY && key !== SAVED_AT_KEY) app.delete(key);
    }
  });
}

/** 저장본을 읽는다. 저장한 적이 없으면 null, 읽지 못하면 예외를 던진다. */
export async function loadState(): Promise<unknown> {
  const saved = await transact("readonly", async (app) => {
    const savedAt: number | undefined = await result(app.get(SAVED_AT_KEY));
    return savedAt ? { savedAt, state: await result(app.get(STATE_KEY)) } : null;
  });
  if (saved) {
    knownSavedAt = saved.savedAt;
    return saved.state;
  }
  // 예전 버전이 localStorage에 남긴 기록을 이어받는다.
  const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
  return legacy ? JSON.parse(legacy) : null;
}

async function writeState(state: AppState): Promise<void> {
  const used = photoKeysIn(state);
  const added = [...unsavedPhotos].filter(([key]) => used.has(key));
  const savedAt = Math.max(Date.now(), knownSavedAt + 1);
  knownSavedAt = savedAt;
  await transact("readwrite", async (app, photoStore) => {
    for (const [key, photo] of added) photoStore.put(photo, key);
    for (const key of await result(photoStore.getAllKeys())) {
      if (!used.has(String(key))) photoStore.delete(key);
    }
    app.put(state, STATE_KEY);
    app.put(savedAt, SAVED_AT_KEY);
  });
  for (const [key] of added) unsavedPhotos.delete(key);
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
  // 저장을 기다리던 상태가 지운 뒤에 다시 쓰이지 않게 한다.
  pending = null;
  await transact("readwrite", async (app, photoStore) => {
    app.clear();
    photoStore.clear();
  });
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  knownSavedAt = 0;
  unsavedPhotos.clear();
}
