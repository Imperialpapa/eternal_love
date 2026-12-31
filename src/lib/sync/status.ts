import { useSyncExternalStore } from "react";
import type { SyncStatus } from "@/lib/sync/engine";

/**
 * 연결 상태는 사진을 옮기는 동안 한 장마다 바뀐다. 기록과 함께 두면 그때마다 화면 전체를
 * 다시 그리게 되므로, 보여 주는 곳에서만 따로 읽는다.
 */
const CONNECTING: SyncStatus = { kind: "connecting" };
let current = CONNECTING;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function showSyncStatus(next: SyncStatus): void {
  if (
    current.kind === next.kind &&
    current.describe?.() === next.describe?.()
  ) {
    return;
  }
  current = next;
  listeners.forEach((notify) => notify());
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => CONNECTING
  );
}

/** 서버에서 이 기기의 연결이 끊어졌는지 */
export function useIsDisconnected(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => current.kind === "lost",
    () => false
  );
}
