import React from "react";

/** 아직 기록이 없는 목록 자리에 보여 주는 안내 */
export function EmptyHint({ children }: { children: React.ReactNode }) {
  return (
    <p className="col-span-full rounded-3xl border border-dashed border-cream-300 px-4 py-10 text-center text-sm text-warmgray-500">
      {children}
    </p>
  );
}
