"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCheck,
  Compass,
  Heart,
  Home,
  Images,
  MapPin,
  MessageCircleHeart,
  Repeat2,
  Settings,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { t } from "@/lib/language";
import { describeNotification } from "@/lib/notifications";
import { useAppStore } from "@/lib/store";
import { useSyncStatus } from "@/lib/sync/status";
import { cn, getDaysTogether } from "@/lib/utils";
import { CoupleConnectModal } from "@/components/couple/CoupleConnectModal";
import {
  SyncStatusLabel,
  SyncStatusLink,
} from "@/components/couple/SyncStatusLabel";
import { Onboarding } from "@/components/onboarding/Onboarding";

const NAV_ITEMS = [
  { href: "/", label: () => t("홈", "Home"), icon: Home },
  {
    href: "/story",
    label: () => t("우리 이야기", "Our story"),
    icon: MessageCircleHeart,
  },
  {
    href: "/calendar",
    label: () => t("공동 캘린더", "Shared calendar"),
    icon: CalendarDays,
  },
  { href: "/memories", label: () => t("추억 앨범", "Memories"), icon: Images },
  {
    href: "/places",
    label: () => t("함께 가고 싶은 곳", "Places to go together"),
    icon: MapPin,
  },
  {
    href: "/living",
    label: () => t("공동 생활", "Shared living"),
    icon: Wallet,
  },
  {
    href: "/future",
    label: () => t("우리의 미래", "Our future"),
    icon: Compass,
  },
  { href: "/settings", label: () => t("설정", "Settings"), icon: Settings },
];

const MOBILE_TABS = [
  { href: "/", label: () => t("홈", "Home"), icon: Home },
  {
    href: "/story",
    label: () => t("이야기", "Story"),
    icon: MessageCircleHeart,
  },
  {
    href: "/calendar",
    label: () => t("캘린더", "Calendar"),
    icon: CalendarDays,
  },
  { href: "/memories", label: () => t("추억", "Memories"), icon: Images },
  { href: "/living", label: () => t("생활", "Living"), icon: Wallet },
  { href: "/future", label: () => t("미래", "Future"), icon: Sparkles },
];

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status">
      <Heart className="h-10 w-10 animate-pulse fill-rosewood-400 text-rosewood-400" />
      <span className="sr-only">{t("불러오는 중", "Loading")}</span>
    </div>
  );
}

function LoadFailed() {
  const { retryLoad, startOver } = useAppStore();
  const handleStartOver = async () => {
    if (
      !window.confirm(
        t(
          "저장된 기록을 모두 지우고 처음부터 시작할까요?\n지운 기록은 되돌릴 수 없어요.",
          "Delete all saved records and start over?\nThis can't be undone."
        )
      )
    ) {
      return;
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
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <AlertTriangle className="h-10 w-10 text-amber-600" />
      <h1 className="text-lg font-bold text-warmgray-900">
        {t(
          "저장된 기록을 불러오지 못했어요",
          "Your records couldn't be opened"
        )}
      </h1>
      <p className="text-sm leading-relaxed text-warmgray-600">
        {t(
          "기록은 지우지 않고 그대로 두었어요. 다시 시도하거나 앱을 완전히 닫았다가 열어 주세요.",
          "Nothing was deleted. Try again, or close the app completely and open it again."
        )}
      </p>
      <button onClick={retryLoad} className="btn-primary">
        {t("다시 시도", "Try again")}
      </button>
      <button
        onClick={handleStartOver}
        className="text-xs text-warmgray-500 underline"
      >
        {t("기록을 지우고 처음부터 시작", "Delete the records and start over")}
      </button>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    phase,
    revision,
    saveFailed,
    state,
    currentUser,
    partnerUser,
    unreadNotificationsCount,
    switchActiveUser,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAppStore();
  const syncStatus = useSyncStatus();

  const [notiOpen, setNotiOpen] = useState(false);
  const [coupleInfoOpen, setCoupleInfoOpen] = useState(false);

  if (phase === "loading") return <Splash />;
  if (phase === "failed") return <LoadFailed />;
  if (phase === "onboarding") return <Onboarding />;

  const daysTogether = getDaysTogether(state.couple.startedAt);
  const myNotifications = state.notifications.filter(
    (n) => n.recipientId === currentUser.id
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 border-r border-cream-200/90 bg-white/80 backdrop-blur-xl z-30">
        <div className="p-6 pb-4">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-rosewood-400 to-rosewood-600 text-white shadow-card transition group-hover:scale-105">
              <Heart className="h-5 w-5 fill-white" />
            </div>
            <div>
              <p className="font-serif text-lg font-bold tracking-tight text-warmgray-900">
                OUR DAYS
              </p>
              <p className="text-[11px] font-medium tracking-wider text-rosewood-500 uppercase">
                Together, Every Day.
              </p>
            </div>
          </Link>

          {/* Couple Status Pill */}
          <div className="mt-5 rounded-2xl border border-rosewood-100 bg-gradient-to-br from-rosewood-50/80 to-cream-50 p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center -space-x-2">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-sm shadow-sm"
                  style={{ backgroundColor: state.users[0].avatarBg }}
                  title={state.users[0].displayName}
                >
                  {state.users[0].avatarEmoji}
                </span>
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-sm shadow-sm"
                  style={{ backgroundColor: state.users[1].avatarBg }}
                  title={state.users[1].displayName}
                >
                  {state.users[1].avatarEmoji}
                </span>
              </div>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-rosewood-600 shadow-sm">
                D+{daysTogether}
              </span>
            </div>
            <p className="mt-2 text-xs font-semibold text-warmgray-800 truncate">
              {state.couple.coupleName}
            </p>
            <div className="mt-2 flex items-center justify-between text-[11px] text-warmgray-500">
              {state.sync ? (
                <Link href="/settings" className="hover:underline">
                  <SyncStatusLabel />
                </Link>
              ) : (
                <span>{t("이 기기에만 저장", "Saved on this device only")}</span>
              )}
              <button
                onClick={() => setCoupleInfoOpen(true)}
                className="font-semibold text-rosewood-600 hover:underline"
              >
                {t("공간 정보", "Our space")}
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 px-4 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "bg-rosewood-500 text-white shadow-card"
                    : "text-warmgray-600 hover:bg-cream-100 hover:text-warmgray-900"
                )}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label()}</span>
              </Link>
            );
          })}
        </nav>

        {/* Active User Switcher (Demo / Dual perspective testing) */}
        {!state.sync && (
          <div className="p-4 border-t border-cream-200/80 space-y-2.5">
            <button
              onClick={switchActiveUser}
              className="w-full flex items-center justify-between rounded-2xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-left transition hover:bg-cream-100"
              title={t(
                "상대방 시점으로 전환하여 양방향 기능을 바로 테스트해 보세요",
                "Use the app as your partner"
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm"
                  style={{ backgroundColor: currentUser.avatarBg }}
                >
                  {currentUser.avatarEmoji}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-warmgray-900 truncate">
                    {t("현재", "Now")}: {currentUser.nickname}
                  </p>
                  <p className="text-[11px] text-warmgray-500 truncate">
                    {t(
                      `${partnerUser.nickname} 시점으로 전환`,
                      `Switch to ${partnerUser.nickname}`
                    )}
                  </p>
                </div>
              </div>
              <Repeat2 className="h-4 w-4 text-rosewood-500 shrink-0" />
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-72 flex flex-col min-h-screen">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 border-b border-cream-200/80 bg-cream-50/85 pt-[env(safe-area-inset-top)] backdrop-blur-lg">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
            {/* Mobile Brand */}
            <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
              <Link href="/" className="flex min-w-0 items-center gap-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rosewood-400 to-rosewood-600 text-white shadow-sm">
                  <Heart className="h-4 w-4 fill-white" />
                </div>
                <div className="min-w-0">
                  <p className="font-serif text-base font-bold leading-none text-warmgray-900">
                    OUR DAYS
                  </p>
                  <p className="line-clamp-2 text-[10px] font-semibold text-rosewood-500">
                    D+{daysTogether} · {currentUser.nickname}
                  </p>
                </div>
              </Link>
            </div>

            {/* Desktop Greeting */}
            <div className="hidden lg:flex items-center gap-3">
              <span className="text-sm font-medium text-warmgray-600">
                {t("안녕하세요,", "Hello,")}{" "}
                <strong className="text-warmgray-900">
                  {currentUser.nickname}
                </strong>
                {t("님", "")} ·{" "}
                <span className="text-rosewood-600 font-semibold">
                  {t(
                    `${partnerUser.nickname}님과 함께한 ${daysTogether}일째`,
                    `Day ${daysTogether} with ${partnerUser.nickname}`
                  )}
                </span>
              </span>
            </div>

            {/* Quick Right Actions */}
            <div className="flex shrink-0 items-center gap-2">
              {state.sync ? (
                <SyncStatusLink className="lg:hidden" />
              ) : (
                <button
                  onClick={switchActiveUser}
                  className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-white px-2.5 py-1.5 text-xs font-medium text-warmgray-700"
                  title={t("파트너 시점 전환", "Switch person")}
                >
                  <span>{currentUser.avatarEmoji}</span>
                  <Repeat2 className="h-3.5 w-3.5 text-rosewood-500" />
                </button>
              )}

              <button
                onClick={() => setCoupleInfoOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-white px-3 py-1.5 text-xs font-medium text-warmgray-700 transition hover:bg-cream-100"
              >
                <Heart className="h-3.5 w-3.5 text-rosewood-500" />
                <span>{t("공간 정보", "Our space")}</span>
              </button>

              <Link
                href="/places"
                className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-cream-200 bg-white text-warmgray-600"
                aria-label={t("함께 가고 싶은 곳", "Places to go together")}
              >
                <MapPin className="h-4 w-4" />
              </Link>

              <Link
                href="/settings"
                className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-cream-200 bg-white text-warmgray-600"
                aria-label={t("설정", "Settings")}
              >
                <Settings className="h-4 w-4" />
              </Link>

              <button
                onClick={() => setNotiOpen((v) => !v)}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-cream-200 bg-white text-warmgray-700 transition hover:bg-cream-100"
                aria-label={t("알림", "Notifications")}
              >
                <Bell className="h-4 w-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-rosewood-500 px-1 text-[10px] font-bold text-white">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        {saveFailed && (
          <div
            role="alert"
            className="flex items-start gap-2.5 border-b border-amber-300 bg-amber-50 px-4 py-3 text-sm text-warmgray-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p>
              {t(
                "방금 바꾼 내용을 저장하지 못했어요. 앱을 닫으면 사라질 수 있으니",
                "Your last change couldn't be saved and may be lost when you close the app."
              )}{" "}
              <Link href="/settings" className="font-semibold underline">
                {t("설정에서 백업", "Save a backup in Settings")}
              </Link>
              {t(
                "을 내려받고 휴대폰 저장 공간을 확인해 주세요.",
                " and check the free space on your phone."
              )}
            </p>
          </div>
        )}

        {state.sync &&
          !pathname.startsWith("/settings") &&
          (syncStatus.kind === "lost" || syncStatus.kind === "error") && (
            <Link
              href="/settings"
              role="alert"
              className="flex items-start gap-2.5 border-b border-amber-300 bg-amber-50 px-4 py-3 text-sm text-warmgray-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                {syncStatus.describe?.()}{" "}
                <span className="font-semibold underline">
                  {t("설정에서 확인하기", "Check Settings")}
                </span>
              </span>
            </Link>
          )}

        {/* 시점이나 기록이 통째로 바뀌면 양식에 이전 사람의 값이 남지 않도록 새로 그린다. */}
        <main
          key={`${currentUser.id}:${revision}`}
          className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pb-10"
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-cream-200 bg-white/95 backdrop-blur-lg px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-6 gap-1">
          {MOBILE_TABS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center rounded-xl py-1.5 text-[10px] font-medium transition",
                  active ? "text-rosewood-600 bg-rosewood-50/80" : "text-warmgray-500"
                )}
              >
                <Icon
                  className={cn("h-4.5 w-4.5 mb-0.5", active && "stroke-[2.3]")}
                />
                <span>{item.label()}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Notification Slide-over Drawer */}
      {notiOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-warmgray-900/25 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white h-full shadow-float flex flex-col">
            <div className="flex items-center justify-between border-b border-cream-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-warmgray-900">
                  {t("알림 센터", "Notifications")}
                </h2>
                <p className="text-xs text-warmgray-500">
                  {t(
                    `${currentUser.nickname}님에게 도착한 소식`,
                    `News for ${currentUser.nickname}`
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 rounded-xl bg-cream-100 px-2.5 py-1.5 text-xs font-medium text-warmgray-700 hover:bg-cream-200"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  {t("모두 읽음", "Mark all read")}
                </button>
                <button
                  onClick={() => setNotiOpen(false)}
                  aria-label={t("닫기", "Close")}
                  className="rounded-xl p-1.5 text-warmgray-500 hover:bg-cream-100"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {myNotifications.length === 0 ? (
                <div className="py-16 text-center text-sm text-warmgray-400">
                  {t("새로운 알림이 없습니다.", "Nothing new.")}
                </div>
              ) : (
                myNotifications.map((noti) => {
                  const { title, body } = describeNotification(
                    noti,
                    partnerUser.nickname
                  );
                  return (
                    <Link
                      key={noti.id}
                      href={noti.targetUrl}
                      onClick={() => {
                        markNotificationRead(noti.id);
                        setNotiOpen(false);
                      }}
                      className={cn(
                        "block rounded-2xl border p-3.5 transition",
                        noti.isRead
                          ? "border-cream-200 bg-cream-50/50"
                          : "border-rosewood-200 bg-rosewood-50/60"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-warmgray-900">
                          {title}
                        </p>
                        {!noti.isRead && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-rosewood-500" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-warmgray-600">{body}</p>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {coupleInfoOpen && (
        <CoupleConnectModal onClose={() => setCoupleInfoOpen(false)} />
      )}
    </div>
  );
}
