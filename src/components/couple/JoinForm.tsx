"use client";

import React, { useState } from "react";
import { useServerAction } from "@/components/couple/use-server-action";
import { isInstalledApp, isIOS } from "@/lib/browser";
import { t } from "@/lib/language";
import { isSampleSpace } from "@/lib/seed-data";
import { useAppStore } from "@/lib/store";

/** 메신저에서는 초대 글이 통째로 복사되므로, 그 안에서 코드를 찾는다. */
function findCode(text: string): string {
  return /[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}/i.exec(text)?.[0] ?? text;
}

/** 상대방(또는 내 다른 기기)에게 받은 초대 코드로 이 휴대폰을 연결한다. */
export function JoinForm({ onJoined }: { onJoined?: () => void }) {
  const { phase, state, joinSpace } = useAppStore();
  const { busy, problem, run } = useServerAction();
  const [text, setText] = useState("");
  const [keepMine, setKeepMine] = useState(!isSampleSpace(state));
  // 끊어졌던 휴대폰은 하던 곳부터 이어 가므로 고를 것이 없다.
  const hasOwnRecords = phase === "ready" && !state.sync;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      isIOS() &&
      !isInstalledApp() &&
      !window.confirm(
        t(
          "여기서 연결하면 홈 화면에 추가한 앱에서는 기록이 보이지 않고, 코드도 다시 쓸 수 없어요.\n그래도 Safari에서 연결할까요?",
          "If you connect here, your records won't show up in the Home Screen app, and this code can't be used again.\nConnect in Safari anyway?"
        )
      )
    ) {
      return;
    }
    if (
      hasOwnRecords &&
      !keepMine &&
      !window.confirm(
        t(
          "이 휴대폰에 있던 기록을 지우고 상대방의 기록으로 바꿀까요?\n지운 기록은 되돌릴 수 없어요.",
          "Delete the records on this phone and use your partner's instead?\nThis can't be undone."
        )
      )
    ) {
      return;
    }
    void run(async () => {
      await joinSpace(findCode(text), !hasOwnRecords || keepMine);
      onJoined?.();
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <label
        htmlFor="invite-code"
        className="block text-xs font-semibold text-warmgray-600"
      >
        {t("받은 초대 코드", "Invite code you received")}
      </label>
      <div className="flex gap-2">
        <input
          id="invite-code"
          type="text"
          required
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="ABCD-EFGH"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="input-field min-w-0 flex-1"
        />
        <button type="submit" disabled={busy} className="btn-primary shrink-0">
          {busy ? t("연결 중…", "Connecting…") : t("연결", "Connect")}
        </button>
      </div>
      {hasOwnRecords && (
        <label className="flex cursor-pointer items-start gap-2 text-xs text-warmgray-700">
          <input
            type="checkbox"
            checked={keepMine}
            onChange={(e) => setKeepMine(e.target.checked)}
            className="mt-0.5 rounded border-cream-300 text-rosewood-500"
          />
          {t(
            "이 휴대폰에 있던 기록도 합치기",
            "Also add the records on this phone"
          )}
        </label>
      )}
      {problem && (
        <p role="alert" className="text-xs leading-relaxed text-rosewood-700">
          {problem.describe()}
        </p>
      )}
    </form>
  );
}
