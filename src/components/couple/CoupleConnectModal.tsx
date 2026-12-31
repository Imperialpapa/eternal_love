"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart, Smartphone, X } from "lucide-react";
import { t } from "@/lib/language";
import { useAppStore } from "@/lib/store";
import { CAN_SYNC } from "@/lib/firebase/client";
import { getTodayStr } from "@/lib/utils";

export function CoupleConnectModal({ onClose }: { onClose: () => void }) {
  const { state, updateCouple } = useAppStore();
  const [startedAt, setStartedAt] = useState(state.couple.startedAt);
  const [coupleName, setCoupleName] = useState(state.couple.coupleName);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!coupleName.trim() || !startedAt) return;
    updateCouple({ coupleName: coupleName.trim(), startedAt });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-warmgray-900/35 backdrop-blur-xs p-4">
      <form
        onSubmit={handleSave}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl border border-cream-200 bg-white p-6 shadow-float"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rosewood-50">
              <Heart className="h-5 w-5 fill-rosewood-500 text-rosewood-500" />
            </div>
            <h2 className="text-lg font-bold text-warmgray-900">
              {t("우리 공간 정보", "Our space")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("닫기", "Close")}
            className="rounded-xl p-1.5 text-warmgray-400 hover:bg-cream-100 hover:text-warmgray-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="couple-name"
              className="text-xs font-medium text-warmgray-600"
            >
              {t("공간 이름", "Name of your space")}
            </label>
            <input
              id="couple-name"
              type="text"
              required
              value={coupleName}
              onChange={(e) => setCoupleName(e.target.value)}
              className="input-field mt-1"
            />
          </div>
          <div>
            <label
              htmlFor="couple-started-at"
              className="text-xs font-medium text-warmgray-600"
            >
              {t(
                "처음 만난 날 (기념일 기준)",
                "The day you met (anniversaries count from here)"
              )}
            </label>
            <input
              id="couple-started-at"
              type="date"
              required
              max={getTodayStr()}
              value={startedAt}
              onChange={(e) => setStartedAt(e.target.value)}
              className="input-field mt-1"
            />
          </div>
        </div>

        {!state.sync && (
          <div className="mt-4 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-warmgray-700">
            <Smartphone className="h-4 w-4 shrink-0 text-amber-700" />
            <p>
              {t(
                "지금은 이 기기에만 저장되고, 시점 전환 버튼으로 두 사람의 기록을 함께 남길 수 있어요.",
                "For now everything is saved on this device only, and you can both write here by switching person."
              )}{" "}
              {CAN_SYNC ? (
                <Link
                  href="/settings"
                  onClick={onClose}
                  className="font-semibold text-rosewood-600 underline"
                >
                  {t("설정에서 두 휴대폰 연결하기", "Connect two phones in Settings")}
                </Link>
              ) : (
                t(
                  "초대 코드로 두 휴대폰을 연결하는 기능은 아직 준비 중이에요.",
                  "Connecting two phones with an invite code isn't ready yet."
                )
              )}
            </p>
          </div>
        )}

        <button type="submit" className="btn-primary mt-5 w-full">
          {t("저장", "Save")}
        </button>
      </form>
    </div>
  );
}
