"use client";

import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  Database,
  Download,
  HeartHandshake,
  Pencil,
  RotateCcw,
  Shield,
  Upload,
  User,
} from "lucide-react";
import { ConnectSection } from "@/components/couple/ConnectSection";
import { CoupleConnectModal } from "@/components/couple/CoupleConnectModal";
import { LanguageSwitch } from "@/components/ui/LanguageSwitch";
import { saveFile } from "@/lib/browser";
import { plural, t } from "@/lib/language";
import { useAppStore } from "@/lib/store";
import { useIsDisconnected } from "@/lib/sync/status";
import { CAN_SYNC } from "@/lib/firebase/client";
import { toServerError } from "@/lib/sync/api";
import { cn, getTodayStr } from "@/lib/utils";
import type { Visibility } from "@/types/domain";

const getFeatureStatus = (sharing: "off" | "on" | "lost") => [
  {
    label: t("기록 저장 위치", "Records are saved on"),
    value:
      sharing === "on"
        ? t("이 기기 · 서버", "This device · server")
        : t("이 기기", "This device"),
    ready: true,
  },
  {
    label: t("홈 화면 설치 · 오프라인 실행", "Home Screen app · works offline"),
    value: t("사용 가능", "Available"),
    ready: true,
  },
  {
    label: t("두 휴대폰 실시간 공유", "Sharing between two phones"),
    value: {
      on: t("사용 중", "On"),
      lost: t("끊어짐", "Disconnected"),
      off: CAN_SYNC
        ? t("사용 가능", "Available")
        : t("준비 중", "Coming soon"),
    }[sharing],
    ready: CAN_SYNC && sharing !== "lost",
  },
  {
    label: t("Google 캘린더 자동 동기화", "Automatic Google Calendar sync"),
    value: t("준비 중", "Coming soon"),
    ready: false,
  },
  {
    label: t("푸시 알림", "Push notifications"),
    value: t("준비 중", "Coming soon"),
    ready: false,
  },
];

export default function SettingsPage() {
  const {
    state,
    currentUser,
    partnerUser,
    updateCurrentUser,
    switchActiveUser,
    startOver,
    leaveSpace,
    exportAllDataJson,
    importDataJson,
  } = useAppStore();
  const isConnected = Boolean(state.sync);
  const isDisconnected = useIsDisconnected();
  const sharing = !isConnected ? "off" : isDisconnected ? "lost" : "on";

  const [nickname, setNickname] = useState(currentUser.nickname);
  const [bio, setBio] = useState(currentUser.bio);
  const [birthday, setBirthday] = useState(currentUser.birthday);
  const [defaultVis, setDefaultVis] = useState<Visibility>(
    currentUser.defaultVisibility
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [coupleInfoOpen, setCoupleInfoOpen] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  const notify = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateCurrentUser({
      nickname: nickname.trim() || currentUser.nickname,
      bio: bio.trim(),
      birthday,
      defaultVisibility: defaultVis,
    });
    notify(
      t(
        "개인 프로필 및 공유 기본 권한이 저장되었습니다.",
        "Your profile and sharing default are saved."
      )
    );
  };

  const handleDownloadBackup = async () => {
    const { json, missingPhotos } = await exportAllDataJson();
    const saved = await saveFile(
      `our-days-backup-${getTodayStr()}.json`,
      "application/json",
      json
    );
    if (!saved) return;
    notify(
      missingPhotos === 0
        ? t("백업 파일을 저장했습니다.", "The backup file is saved.")
        : t(
            `백업 파일을 저장했지만, 아직 받지 못한 사진 ${missingPhotos}장은 빠졌어요.`,
            `The backup file is saved without ${plural(missingPhotos, "photo")} not received yet.`
          )
    );
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (
      !file ||
      !window.confirm(
        t(
          "지금 이 기기에 있는 기록을 백업 파일의 내용으로 모두 바꿀까요?\n바꾼 뒤에는 되돌릴 수 없어요.",
          "Replace everything on this device with the contents of the backup file?\nThis can't be undone."
        )
      )
    ) {
      return;
    }
    window.alert(
      importDataJson(await file.text())
        ? t("백업 파일을 불러왔어요.", "The backup file is loaded.")
        : t(
            "OUR DAYS에서 내려받은 백업 파일(.json)이 아니에요.",
            "This isn't a backup file (.json) saved from OUR DAYS."
          )
    );
  };

  const handleStartOver = async () => {
    if (
      !window.confirm(
        isConnected
          ? t(
              "이 기기의 연결을 끊고 기록을 모두 지울까요?\n연결된 다른 기기의 기록은 그대로 남아요. 연결된 기기가 이것뿐이면 서버의 기록도 지워져 되돌릴 수 없어요.",
              "Disconnect this device and delete all records on it?\nOther connected devices keep theirs. If this is the only one, the copy on the server is deleted too and can't be restored."
            )
          : t(
              "이 기기의 기록을 모두 지우고 처음부터 시작할까요?\n백업하지 않은 기록은 되돌릴 수 없어요.",
              "Delete all records on this device and start over?\nAnything you haven't backed up will be gone for good."
            )
      )
    ) {
      return;
    }
    if (isConnected) {
      try {
        await leaveSpace();
      } catch (err) {
        const reason = toServerError(err).describe();
        if (
          !window.confirm(
            t(
              `${reason}\n\n서버에 알리지 않고 이 기기의 기록만 지울까요? 서버의 기록은 그대로 남아요.`,
              `${reason}\n\nDelete the records on this device without telling the server? The copy on the server will stay there.`
            )
          )
        ) {
          return;
        }
      }
    }
    try {
      await startOver();
    } catch {
      window.alert(
        t(
          "기록을 지우지 못했어요. 잠시 후 다시 시도해 주세요.",
          "Your records couldn't be deleted. Please try again in a moment."
        )
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-rosewood-500">
            {t("Settings & Privacy · 설정", "Settings & Privacy")}
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold text-warmgray-900">
            {t(
              "프로필, 공유 권한 및 기록 보관 설정",
              "Your profile, sharing and records"
            )}
          </h1>
        </div>
        <LanguageSwitch />
      </div>

      {savedNotice && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-2 rounded-2xl border border-sage-200 bg-sage-50 px-4 py-3 text-xs font-semibold text-sage-600 shadow-float lg:bottom-8"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile & Visibility */}
        <form
          onSubmit={handleSaveProfile}
          className="card-surface p-6 lg:col-span-6 space-y-4 h-fit"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="flex min-w-0 items-center gap-2">
              <User className="h-5 w-5 shrink-0 text-rosewood-500" />
              <h2 className="text-base font-bold text-warmgray-900">
                {t(
                  `${currentUser.nickname}님의 프로필`,
                  `${currentUser.nickname}'s profile`
                )}
              </h2>
            </div>
            {!isConnected && (
              <button
                type="button"
                onClick={switchActiveUser}
                className="shrink-0 text-xs font-semibold text-rosewood-600 hover:underline"
              >
                {t(
                  `${partnerUser.nickname} 시점으로 전환`,
                  `Switch to ${partnerUser.nickname}`
                )}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="nickname"
                className="text-xs font-semibold text-warmgray-600"
              >
                {t("애칭 / 닉네임", "Nickname")}
              </label>
              <input
                id="nickname"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label
                htmlFor="birthday"
                className="text-xs font-semibold text-warmgray-600"
              >
                {t("생일", "Birthday")}
              </label>
              <input
                id="birthday"
                type="date"
                value={birthday}
                onChange={(e) => setBirthday(e.target.value)}
                className="input-field mt-1"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="bio"
              className="text-xs font-semibold text-warmgray-600"
            >
              {t("소개 한마디", "About me")}
            </label>
            <input
              id="bio"
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="input-field mt-1"
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-warmgray-600">
              {t(
                "새 기록의 기본 공개 범위",
                "Who can see new records by default"
              )}
            </p>
            <div className="mt-1.5 flex gap-2">
              <button
                type="button"
                aria-pressed={defaultVis === "shared"}
                onClick={() => setDefaultVis("shared")}
                className={cn(
                  "flex-1 rounded-xl py-2 text-xs font-semibold border",
                  defaultVis === "shared"
                    ? "border-rosewood-400 bg-rosewood-50 text-rosewood-700"
                    : "border-cream-200 bg-white text-warmgray-600"
                )}
              >
                {t("커플 공동 공개 (기본)", "Both of us (default)")}
              </button>
              <button
                type="button"
                aria-pressed={defaultVis === "private"}
                onClick={() => setDefaultVis("private")}
                className={cn(
                  "flex-1 rounded-xl py-2 text-xs font-semibold border",
                  defaultVis === "private"
                    ? "border-warmgray-700 bg-warmgray-800 text-white"
                    : "border-cream-200 bg-white text-warmgray-600"
                )}
              >
                {t("개인 영역(나만 보기)", "Only me")}
              </button>
            </div>
          </div>

          <button type="submit" className="btn-primary">
            {t("프로필 저장", "Save profile")}
          </button>
        </form>

        <div className="space-y-6 lg:col-span-6">
          {CAN_SYNC && <ConnectSection />}

          <section className="card-surface p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <HeartHandshake className="h-5 w-5 text-rosewood-500" />
                <h2 className="text-base font-bold text-warmgray-900">
                  {t("우리 공간", "Our space")}
                </h2>
              </div>
              <button
                onClick={() => setCoupleInfoOpen(true)}
                className="btn-secondary text-xs py-2"
              >
                <Pencil className="h-3.5 w-3.5" /> {t("수정", "Edit")}
              </button>
            </div>

            <dl className="rounded-2xl border border-cream-200 bg-cream-50/70 p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-warmgray-500">
                  {t("공간 이름", "Name of your space")}
                </dt>
                <dd className="text-right font-bold text-warmgray-900">
                  {state.couple.coupleName}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-warmgray-500">
                  {t("처음 만난 날", "The day you met")}
                </dt>
                <dd className="font-bold text-warmgray-900">
                  {state.couple.startedAt}
                </dd>
              </div>
            </dl>
          </section>

          <section className="card-surface p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-sage-600" />
              <h2 className="text-base font-bold text-warmgray-900">
                {t("저장 & 연동 상태", "Storage & sync")}
              </h2>
            </div>
            <ul className="space-y-2 text-xs text-warmgray-600">
              {getFeatureStatus(sharing).map((item) => (
                <li
                  key={item.label}
                  className="flex items-center justify-between gap-3"
                >
                  <span>{item.label}</span>
                  <span
                    className={cn(
                      "pill-badge shrink-0",
                      item.ready
                        ? "bg-sage-100 text-sage-600"
                        : "bg-amber-50 text-amber-700"
                    )}
                  >
                    {item.value}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {/* Data ownership (Section 8) */}
      <section className="card-surface p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-rosewood-500" />
          <h2 className="text-base font-bold text-warmgray-900">
            {t("기록 보관", "Your records")}
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-warmgray-600">
          {
            {
              on: t(
                "기록은 이 기기와 이 앱의 Firebase 서버에 저장돼요. '나만 보기' 기록은 서버로 보내지 않으니 이 기기에만 있어요. 서버에 문제가 생길 때를 대비해 가끔 백업해 두세요.",
                "Records are saved on this device and on this app's Firebase server. “Only me” records are never sent, so they're only on this device. Save a backup now and then in case something happens to the server."
              ),
              lost: t(
                "연결이 끊어져서 지금 쓰는 기록은 이 기기에만 저장돼요. 다시 연결하면 서버로 보내요. 그전까지는 백업해 두는 것이 안전해요.",
                "This device is disconnected, so what you write now is saved only here. It will be sent when you connect again. Until then, it's safer to save a backup."
              ),
              off: t(
                "모든 기록은 이 기기 안에만 저장되고 서버로 보내지 않아요. 앱을 지우거나 브라우저 데이터를 삭제하면 함께 사라지니 가끔 백업해 두세요. 백업 파일로 다른 기기에서 이어서 쓸 수도 있어요.",
                "All records stay on this device and are never sent to a server. They disappear if you delete the app or clear your browser data, so save a backup now and then. You can also use the backup file to continue on another device."
              ),
            }[sharing]
          }
        </p>
        <div className="flex flex-wrap gap-3">
          <button onClick={handleDownloadBackup} className="btn-primary text-xs">
            <Download className="h-4 w-4" />
            {t("백업 파일 저장", "Save a backup file")}
          </button>
          <button
            onClick={() =>
              isConnected
                ? window.alert(
                    t(
                      "두 휴대폰이 연결된 동안에는 백업 파일을 불러올 수 없어요. 먼저 '이 기기의 연결 끊기'를 눌러 주세요.",
                      "You can't open a backup file while your phones are connected. Tap “Disconnect this device” first."
                    )
                  )
                : importRef.current?.click()
            }
            className="btn-secondary text-xs"
          >
            <Upload className="h-4 w-4" />
            {t("백업 파일 불러오기", "Open a backup file")}
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleImport}
          />
          <button
            onClick={handleStartOver}
            className="inline-flex items-center gap-2 rounded-2xl border border-rosewood-200 bg-rosewood-50 px-4 py-2.5 text-xs font-semibold text-rosewood-700 hover:bg-rosewood-100"
          >
            <RotateCcw className="h-4 w-4" />
            {t("모두 지우고 처음부터 시작", "Delete everything and start over")}
          </button>
        </div>
      </section>

      {coupleInfoOpen && (
        <CoupleConnectModal onClose={() => setCoupleInfoOpen(false)} />
      )}
    </div>
  );
}
