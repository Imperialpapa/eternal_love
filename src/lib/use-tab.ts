"use client";

import { useSearchParams } from "next/navigation";

/**
 * 화면 안의 탭을 주소의 ?tab= 값으로 관리한다.
 * 알림이나 홈 화면의 링크(/story?tab=chat 등)가 해당 탭을 바로 열 수 있다.
 */
export function useTab<T extends string>(
  tabs: readonly T[]
): [T, (tab: T) => void] {
  const requested = useSearchParams().get("tab");
  const tab = tabs.find((t) => t === requested) ?? tabs[0];
  const selectTab = (next: T) =>
    window.history.replaceState(null, "", `?tab=${next}`);
  return [tab, selectTab];
}
