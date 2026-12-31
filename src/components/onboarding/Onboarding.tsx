"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Smartphone } from "lucide-react";
import { JoinForm } from "@/components/couple/JoinForm";
import { LanguageSwitch } from "@/components/ui/LanguageSwitch";
import { t } from "@/lib/language";
import { useAppStore } from "@/lib/store";
import { isInstalledApp, isIOS } from "@/lib/browser";
import { CAN_SYNC } from "@/lib/supabase/client";
import { getTodayStr } from "@/lib/utils";

const isInsideKakaoTalk = () => /KAKAOTALK/i.test(navigator.userAgent);

/** 기록이 엉뚱한 곳에 쌓이지 않도록, 시작하기 전에 알려야 할 내용 */
function getInstallTip(): string | null {
  if (isInsideKakaoTalk()) {
    return t(
      "카카오톡 안에서 열린 화면이에요. 메뉴에서 '다른 브라우저로 열기'(아이폰은 'Safari로 열기')를 누른 뒤 시작해 주세요. 여기서 쓴 기록은 다른 브라우저에서 보이지 않아요.",
      "This page is open inside KakaoTalk. Open the menu and choose to open it in another browser (Safari on iPhone) before you start. Records you write here won't show up in other browsers."
    );
  }
  if (isInstalledApp()) return null;
  if (isIOS()) {
    return t(
      "먼저 Safari의 공유 버튼 → '홈 화면에 추가'를 누르고, 홈 화면에 생긴 아이콘으로 열어서 시작해 주세요. Safari에서 쓴 기록은 홈 화면 앱으로 옮겨지지 않아요.",
      "First tap Share in Safari → “Add to Home Screen”, then start from the new icon on your Home Screen. Records you write in Safari don't move to the Home Screen app."
    );
  }
  if (/Android/i.test(navigator.userAgent)) {
    return t(
      "브라우저 메뉴(⋮) → '홈 화면에 추가'를 누르면 앱처럼 쓸 수 있어요.",
      "Browser menu (⋮) → “Add to Home screen” lets you use it like an app."
    );
  }
  return null;
}

export function Onboarding() {
  const { startCouple, startWithSample, importDataJson } = useAppStore();
  const router = useRouter();
  const today = getTodayStr();
  const tip = getInstallTip();
  const [myName, setMyName] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [startedAt, setStartedAt] = useState("");
  const [importError, setImportError] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!myName.trim() || !partnerName.trim() || !startedAt) return;
    startCouple({
      myName: myName.trim(),
      partnerName: partnerName.trim(),
      startedAt,
    });
    router.replace("/");
  };

  const handleSample = () => {
    startWithSample();
    router.replace("/");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (importDataJson(await file.text())) router.replace("/");
    else setImportError(true);
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-6 flex justify-end">
        <LanguageSwitch />
      </div>
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rosewood-400 to-rosewood-600 text-white shadow-card">
          <Heart className="h-6 w-6 fill-white" />
        </div>
        <div>
          <h1 className="font-serif text-2xl font-bold text-warmgray-900">
            OUR DAYS
          </h1>
          <p className="text-xs font-medium text-rosewood-500">
            Together, Every Day.
          </p>
        </div>
      </div>

      {tip && (
        <div className="mt-6 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-warmgray-800">
          <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <p>{tip}</p>
        </div>
      )}

      <form onSubmit={handleStart} className="card-surface mt-6 space-y-4 p-6">
        <h2 className="text-base font-bold text-warmgray-900">
          {t("우리 공간 만들기", "Create your space")}
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="my-name"
              className="text-xs font-semibold text-warmgray-600"
            >
              {t("내 애칭", "My nickname")}
            </label>
            <input
              id="my-name"
              type="text"
              required
              maxLength={20}
              value={myName}
              onChange={(e) => setMyName(e.target.value)}
              className="input-field mt-1"
            />
          </div>
          <div>
            <label
              htmlFor="partner-name"
              className="text-xs font-semibold text-warmgray-600"
            >
              {t("상대방 애칭", "Partner's nickname")}
            </label>
            <input
              id="partner-name"
              type="text"
              required
              maxLength={20}
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              className="input-field mt-1"
            />
          </div>
        </div>
        <div>
          <label
            htmlFor="started-at"
            className="text-xs font-semibold text-warmgray-600"
          >
            {t("처음 만난 날", "The day you met")}
          </label>
          <input
            id="started-at"
            type="date"
            required
            max={today}
            value={startedAt}
            onChange={(e) => setStartedAt(e.target.value)}
            className="input-field mt-1"
          />
        </div>
        <button type="submit" className="btn-primary w-full">
          {t("시작하기", "Start")}
        </button>
        <p className="text-xs leading-relaxed text-warmgray-500">
          {t(
            "기록은 이 기기 안에만 저장되고 서버로 보내지 않아요.",
            "Your records stay on this device and are never sent to a server."
          )}{" "}
          {CAN_SYNC
            ? t(
                "두 휴대폰은 나중에 설정에서 연결할 수 있어요.",
                "You can connect two phones later in Settings."
              )
            : t(
                "아직 두 휴대폰이 서로 연결되지는 않아요.",
                "Two phones can't be connected yet."
              )}
        </p>
      </form>

      {/* 코드는 한 번만 쓸 수 있는데, 카카오톡 안에서 쓰면 다른 브라우저에서 기록이 보이지 않는다. */}
      {CAN_SYNC && !isInsideKakaoTalk() && (
        <section className="card-surface mt-4 space-y-3 p-6">
          <h2 className="text-base font-bold text-warmgray-900">
            {t("초대 코드를 받았나요?", "Got an invite code?")}
          </h2>
          <JoinForm onJoined={() => router.replace("/")} />
          <p className="text-xs leading-relaxed text-warmgray-500">
            {t(
              "함께 쓰는 기록과 사진은 이 앱의 서버(Supabase)에도 저장되고, 서버를 관리하는 사람은 그 내용을 볼 수 있어요.",
              "Shared records and photos are also stored on this app's server (Supabase), and whoever runs the server can read them."
            )}
          </p>
        </section>
      )}

      <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-semibold text-rosewood-600">
        <button
          type="button"
          onClick={handleSample}
          className="py-2 hover:underline"
        >
          {t("샘플로 둘러보기", "Look around with a sample")}
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="py-2 hover:underline"
        >
          {t("백업 파일 불러오기", "Open a backup file")}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleImport}
        />
      </div>
      {importError && (
        <p role="alert" className="mt-2 text-center text-sm text-rosewood-700">
          {t(
            "OUR DAYS에서 내려받은 백업 파일(.json)이 아니에요.",
            "This isn't a backup file (.json) saved from OUR DAYS."
          )}
        </p>
      )}
    </div>
  );
}
