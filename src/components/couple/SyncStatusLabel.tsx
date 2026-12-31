"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Cloud,
  CloudOff,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import { t } from "@/lib/language";
import { useAppStore } from "@/lib/store";
import type { SyncStatus } from "@/lib/sync/engine";
import { useSyncStatus } from "@/lib/sync/status";
import { cn } from "@/lib/utils";

const LOOKS: Record<
  SyncStatus["kind"],
  { icon: LucideIcon; color: string; label: () => string }
> = {
  connecting: {
    icon: RefreshCw,
    color: "text-warmgray-500",
    label: () => t("서버와 맞추는 중", "Syncing"),
  },
  synced: {
    icon: Cloud,
    color: "text-sage-600",
    label: () => t("두 휴대폰이 연결됨", "Phones connected"),
  },
  photos: {
    icon: RefreshCw,
    color: "text-sage-600",
    label: () => t("사진 옮기는 중", "Moving photos"),
  },
  offline: {
    icon: CloudOff,
    color: "text-amber-700",
    label: () => t("오프라인", "Offline"),
  },
  lost: {
    icon: AlertTriangle,
    color: "text-rosewood-600",
    label: () => t("연결 끊어짐", "Disconnected"),
  },
  error: {
    icon: AlertTriangle,
    color: "text-amber-700",
    label: () => t("확인이 필요해요", "Needs attention"),
  },
};

function useSyncLook() {
  const { state, partnerUser } = useAppStore();
  const syncStatus = useSyncStatus();
  const look = LOOKS[syncStatus.kind];
  const isAlone = state.sync && !state.sync.devices[partnerUser.id];
  return syncStatus.kind === "synced" && isAlone
    ? {
        ...look,
        label: () =>
          t("상대방을 기다리는 중", "Waiting for your partner"),
      }
    : look;
}

/** 서버와 맞춰진 정도를 아이콘과 짧은 글로 보여 준다. */
export function SyncStatusLabel() {
  const { icon: Icon, color, label } = useSyncLook();
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className={cn("h-3.5 w-3.5 shrink-0", color)} />
      {label()}
    </span>
  );
}

/** 휴대폰 화면 맨 위에 두는 아이콘. 누르면 설정의 연결 정보로 간다. */
export function SyncStatusLink({ className }: { className?: string }) {
  const { icon: Icon, color, label } = useSyncLook();
  return (
    <Link
      href="/settings"
      aria-label={label()}
      title={label()}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-xl border border-cream-200 bg-white",
        className
      )}
    >
      <Icon className={cn("h-4 w-4", color)} />
    </Link>
  );
}
