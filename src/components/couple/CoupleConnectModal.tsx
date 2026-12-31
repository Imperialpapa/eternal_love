"use client";

import React, { useState } from "react";
import { Check, Copy, Heart, RefreshCw, ShieldCheck, X } from "lucide-react";
import { useAppStore } from "@/lib/store";

export function CoupleConnectModal({ onClose }: { onClose: () => void }) {
  const {
    state,
    regenerateInviteCode,
    connectWithInviteCode,
    updateCouple,
  } = useAppStore();

  const [copied, setCopied] = useState(false);
  const [inputCode, setInputCode] = useState("");
  const [startedAt, setStartedAt] = useState(state.couple.startedAt);
  const [coupleName, setCoupleName] = useState(state.couple.coupleName);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(state.couple.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback("복사 권한이 없습니다. 코드를 직접 선택해 복사해 주세요.");
    }
  };

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = connectWithInviteCode(inputCode, startedAt, coupleName);
    if (ok) {
      setFeedback("초대 코드로 커플 공간이 연결되었습니다!");
      setInputCode("");
    } else {
      setFeedback("초대 코드는 4자 이상 입력해 주세요.");
    }
  };

  const handleSaveMeta = () => {
    updateCouple({ startedAt, coupleName });
    setFeedback("커플 공간 기본 정보가 저장되었습니다.");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-warmgray-900/35 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-3xl border border-cream-200 bg-white p-6 shadow-float">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rosewood-50 text-rosewood-600">
              <Heart className="h-5 w-5 fill-rosewood-500" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-warmgray-900">
                커플 연결 및 초대 관리
              </h2>
              <p className="text-xs text-warmgray-500">
                초대 코드 또는 링크를 통해서만 두 사람의 공간이 연결됩니다.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-warmgray-400 hover:bg-cream-100 hover:text-warmgray-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Current Invite Code */}
        <div className="mt-5 rounded-2xl border border-rosewood-100 bg-rosewood-50/50 p-4">
          <p className="text-xs font-semibold text-rosewood-700">
            우리 공간의 초대 코드
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <code className="text-xl font-bold tracking-widest text-warmgray-900">
              {state.couple.inviteCode}
            </code>
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-warmgray-700 shadow-xs hover:bg-cream-50"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    복사됨
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    복사
                  </>
                )}
              </button>
              <button
                onClick={() => {
                  regenerateInviteCode();
                  setFeedback("새 초대 코드가 발급되었습니다.");
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-xs font-medium text-warmgray-600 shadow-xs hover:bg-cream-50"
                title="새 초대 코드 발급"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-warmgray-500">
            <ShieldCheck className="h-3.5 w-3.5 text-sage-600" />
            PostgreSQL RLS 정책으로 연결된 두 사용자 외 데이터 접근이 차단됩니다.
          </p>
        </div>

        {/* Couple Info */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-warmgray-600">
              공간 이름
            </label>
            <input
              type="text"
              value={coupleName}
              onChange={(e) => setCoupleName(e.target.value)}
              className="input-field mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-warmgray-600">
              처음 만난 날 (기념일 기준)
            </label>
            <input
              type="date"
              value={startedAt}
              onChange={(e) => setStartedAt(e.target.value)}
              className="input-field mt-1"
            />
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <button onClick={handleSaveMeta} className="btn-secondary text-xs py-2">
            공간 정보 저장
          </button>
        </div>

        {/* Join via Code */}
        <form
          onSubmit={handleConnect}
          className="mt-5 border-t border-cream-200 pt-4"
        >
          <label className="text-xs font-semibold text-warmgray-700">
            상대방의 초대 코드로 연결하기
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              type="text"
              placeholder="예: OUR-LOVE26"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              className="input-field uppercase"
            />
            <button type="submit" className="btn-primary shrink-0">
              연결하기
            </button>
          </div>
        </form>

        {feedback && (
          <p className="mt-3 rounded-xl bg-sage-50 px-3 py-2 text-xs font-medium text-sage-600">
            {feedback}
          </p>
        )}
      </div>
    </div>
  );
}
