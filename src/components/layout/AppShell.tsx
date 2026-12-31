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
import { useAppStore } from "@/lib/store";
import { cn, getDaysTogether } from "@/lib/utils";
import { CoupleConnectModal } from "@/components/couple/CoupleConnectModal";
import { Onboarding } from "@/components/onboarding/Onboarding";

const NAV_ITEMS = [
  { href: "/", label: "홈", shortLabel: "홈", icon: Home },
  { href: "/story", label: "우리 이야기", shortLabel: "이야기", icon: MessageCircleHeart },
  { href: "/calendar", label: "공동 캘린더", shortLabel: "캘린더", icon: CalendarDays },
  { href: "/memories", label: "추억 앨범", shortLabel: "추억", icon: Images },
  { href: "/places", label: "함께 가고 싶은 곳", shortLabel: "장소", icon: MapPin },
  { href: "/living", label: "공동 생활", shortLabel: "생활", icon: Wallet },
  { href: "/future", label: "우리의 미래", shortLabel: "미래·AI", icon: Compass },
  { href: "/settings", label: "설정", shortLabel: "설정", icon: Settings },
];

const MOBILE_TABS = [
  { href: "/", label: "홈", icon: Home },
  { href: "/story", label: "이야기", icon: MessageCircleHeart },
  { href: "/calendar", label: "캘린더", icon: CalendarDays },
  { href: "/memories", label: "추억", icon: Images },
  { href: "/living", label: "생활", icon: Wallet },
  { href: "/future", label: "미래", icon: Sparkles },
];

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status">
      <Heart className="h-10 w-10 animate-pulse fill-rosewood-400 text-rosewood-400" />
      <span className="sr-only">불러오는 중</span>
    </div>
  );
}

function LoadFailed() {
  const { retryLoad, startOver } = useAppStore();
  const handleStartOver = async () => {
    if (
      !window.confirm(
        "저장된 기록을 모두 지우고 처음부터 시작할까요?\n지운 기록은 되돌릴 수 없어요."
      )
    ) {
      return;
    }
    try {
      await startOver();
    } catch {
      window.alert("기록을 지우지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  };
  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <AlertTriangle className="h-10 w-10 text-amber-600" />
      <h1 className="text-lg font-bold text-warmgray-900">
        저장된 기록을 불러오지 못했어요
      </h1>
      <p className="text-sm leading-relaxed text-warmgray-600">
        기록은 지우지 않고 그대로 두었어요. 다시 시도하거나 앱을 완전히 닫았다가
        열어 주세요.
      </p>
      <button onClick={retryLoad} className="btn-primary">
        다시 시도
      </button>
      <button
        onClick={handleStartOver}
        className="text-xs text-warmgray-500 underline"
      >
        기록을 지우고 처음부터 시작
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
              <span>이 기기에만 저장</span>
              <button
                onClick={() => setCoupleInfoOpen(true)}
                className="font-semibold text-rosewood-600 hover:underline"
              >
                공간 정보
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
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Active User Switcher (Demo / Dual perspective testing) */}
        <div className="p-4 border-t border-cream-200/80 space-y-2.5">
          <button
            onClick={switchActiveUser}
            className="w-full flex items-center justify-between rounded-2xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-left transition hover:bg-cream-100"
            title="상대방 시점으로 전환하여 양방향 기능을 바로 테스트해 보세요"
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
                  현재: {currentUser.nickname}
                </p>
                <p className="text-[11px] text-warmgray-500 truncate">
                  {partnerUser.nickname} 시점으로 전환
                </p>
              </div>
            </div>
            <Repeat2 className="h-4 w-4 text-rosewood-500 shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-72 flex flex-col min-h-screen">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 border-b border-cream-200/80 bg-cream-50/85 pt-[env(safe-area-inset-top)] backdrop-blur-lg">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
            {/* Mobile Brand */}
            <div className="flex items-center gap-2.5 lg:hidden">
              <Link href="/" className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rosewood-400 to-rosewood-600 text-white shadow-sm">
                  <Heart className="h-4 w-4 fill-white" />
                </div>
                <div>
                  <p className="font-serif text-base font-bold leading-none text-warmgray-900">
                    OUR DAYS
                  </p>
                  <p className="text-[10px] font-semibold text-rosewood-500">
                    D+{daysTogether} · {currentUser.nickname}
                  </p>
                </div>
              </Link>
            </div>

            {/* Desktop Greeting */}
            <div className="hidden lg:flex items-center gap-3">
              <span className="text-sm font-medium text-warmgray-600">
                안녕하세요,{" "}
                <strong className="text-warmgray-900">{currentUser.nickname}</strong>님 ·{" "}
                <span className="text-rosewood-600 font-semibold">
                  {partnerUser.nickname}님과 함께한 {daysTogether}일째
                </span>
              </span>
            </div>

            {/* Quick Right Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={switchActiveUser}
                className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-white px-2.5 py-1.5 text-xs font-medium text-warmgray-700"
                title="파트너 시점 전환"
              >
                <span>{currentUser.avatarEmoji}</span>
                <Repeat2 className="h-3.5 w-3.5 text-rosewood-500" />
              </button>

              <button
                onClick={() => setCoupleInfoOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-white px-3 py-1.5 text-xs font-medium text-warmgray-700 transition hover:bg-cream-100"
              >
                <Heart className="h-3.5 w-3.5 text-rosewood-500" />
                <span>공간 정보</span>
              </button>

              <Link
                href="/places"
                className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-cream-200 bg-white text-warmgray-600"
                aria-label="함께 가고 싶은 곳"
              >
                <MapPin className="h-4 w-4" />
              </Link>

              <Link
                href="/settings"
                className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-cream-200 bg-white text-warmgray-600"
                aria-label="설정"
              >
                <Settings className="h-4 w-4" />
              </Link>

              <button
                onClick={() => setNotiOpen((v) => !v)}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-cream-200 bg-white text-warmgray-700 transition hover:bg-cream-100"
                aria-label="알림"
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
              방금 바꾼 내용을 저장하지 못했어요. 앱을 닫으면 사라질 수 있으니{" "}
              <Link href="/settings" className="font-semibold underline">
                설정에서 백업
              </Link>
              을 내려받고 휴대폰 저장 공간을 확인해 주세요.
            </p>
          </div>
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
                <Icon className={cn("h-4.5 w-4.5 mb-0.5", active && "stroke-[2.3]")} />
                <span>{item.label}</span>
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
                  알림 센터
                </h2>
                <p className="text-xs text-warmgray-500">
                  {currentUser.nickname}님에게 도착한 소식
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 rounded-xl bg-cream-100 px-2.5 py-1.5 text-xs font-medium text-warmgray-700 hover:bg-cream-200"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  모두 읽음
                </button>
                <button
                  onClick={() => setNotiOpen(false)}
                  aria-label="닫기"
                  className="rounded-xl p-1.5 text-warmgray-500 hover:bg-cream-100"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {myNotifications.length === 0 ? (
                <div className="py-16 text-center text-sm text-warmgray-400">
                  새로운 알림이 없습니다.
                </div>
              ) : (
                myNotifications.map((noti) => (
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
                        {noti.title}
                      </p>
                      {!noti.isRead && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-rosewood-500" />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-warmgray-600">{noti.body}</p>
                  </Link>
                ))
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
