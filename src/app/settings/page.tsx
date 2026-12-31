"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Database,
  Download,
  HeartHandshake,
  Link2,
  RotateCcw,
  Shield,
  Unlink,
  User,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Visibility } from "@/types/domain";

export default function SettingsPage() {
  const {
    state,
    currentUser,
    partnerUser,
    supabaseEnabled,
    updateCurrentUser,
    updateCouple,
    switchActiveUser,
    regenerateInviteCode,
    disconnectCouple,
    resetDemoData,
    exportAllDataJson,
  } = useAppStore();

  const [nickname, setNickname] = useState(currentUser.nickname);
  const [bio, setBio] = useState(currentUser.bio);
  const [birthday, setBirthday] = useState(currentUser.birthday);
  const [defaultVis, setDefaultVis] = useState<Visibility>(
    currentUser.defaultVisibility
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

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
    notify("개인 프로필 및 공유 기본 권한이 저장되었습니다.");
  };

  const handleDownloadBackup = () => {
    const json = exportAllDataJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `our-days-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("전체 데이터가 JSON 백업 파일로 다운로드되었습니다.");
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-rosewood-500">
          Settings & Privacy · 설정
        </p>
        <h1 className="mt-1 font-serif text-2xl font-bold text-warmgray-900">
          커플 연결, 공유 권한 및 개인정보 보호 설정
        </h1>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-2xl border border-sage-200 bg-sage-50 px-4 py-3 text-xs font-semibold text-sage-600">
          <CheckCircle2 className="h-4 w-4" />
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile & Visibility */}
        <form
          onSubmit={handleSaveProfile}
          className="card-surface p-6 lg:col-span-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-rosewood-500" />
              <h2 className="text-base font-bold text-warmgray-900">
                개인 프로필 & 공유 권한
              </h2>
            </div>
            <button
              type="button"
              onClick={switchActiveUser}
              className="text-xs font-semibold text-rosewood-600 hover:underline"
            >
              {partnerUser.nickname} 계정으로 전환
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                애칭 / 닉네임
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                생일
              </label>
              <input
                type="date"
                value={birthday}
                onChange={(e) => setBirthday(e.target.value)}
                className="input-field mt-1"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-warmgray-600">
              소개 한마디
            </label>
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="input-field mt-1"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-warmgray-600">
              새 기록의 기본 공개 범위
            </label>
            <div className="mt-1.5 flex gap-2">
              <button
                type="button"
                onClick={() => setDefaultVis("shared")}
                className={cn(
                  "flex-1 rounded-xl py-2 text-xs font-semibold border",
                  defaultVis === "shared"
                    ? "border-rosewood-400 bg-rosewood-50 text-rosewood-700"
                    : "border-cream-200 bg-white text-warmgray-600"
                )}
              >
                커플 공동 공개 (기본)
              </button>
              <button
                type="button"
                onClick={() => setDefaultVis("private")}
                className={cn(
                  "flex-1 rounded-xl py-2 text-xs font-semibold border",
                  defaultVis === "private"
                    ? "border-warmgray-700 bg-warmgray-800 text-white"
                    : "border-cream-200 bg-white text-warmgray-600"
                )}
              >
                개인 영역(나만 보기)
              </button>
            </div>
          </div>

          <button type="submit" className="btn-primary">
            프로필 저장
          </button>
        </form>

        {/* Couple Connection & External Integrations */}
        <div className="space-y-6 lg:col-span-6">
          <section className="card-surface p-6 space-y-4">
            <div className="flex items-center gap-2">
              <HeartHandshake className="h-5 w-5 text-rosewood-500" />
              <h2 className="text-base font-bold text-warmgray-900">
                커플 연결 상태
              </h2>
            </div>

            <div className="rounded-2xl border border-cream-200 bg-cream-50/70 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-warmgray-500">커플 공간</span>
                <span className="font-bold text-warmgray-900">
                  {state.couple.coupleName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-warmgray-500">연결 상태</span>
                <span className="font-bold text-sage-600">
                  {state.couple.status === "active"
                    ? "연결됨 (Active)"
                    : "연결 해제됨"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-warmgray-500">초대 코드</span>
                <code className="font-bold text-rosewood-600">
                  {state.couple.inviteCode}
                </code>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  const code = regenerateInviteCode();
                  notify(`새 초대 코드(${code})가 발급되었습니다.`);
                }}
                className="btn-secondary text-xs py-2"
              >
                <Link2 className="h-3.5 w-3.5" /> 초대 코드 재발급
              </button>
              <button
                onClick={() => {
                  updateCouple({
                    googleCalendarSync: !state.couple.googleCalendarSync,
                  });
                  notify("Google Calendar 자동 동기화 설정이 변경되었습니다.");
                }}
                className="btn-secondary text-xs py-2"
              >
                Google Calendar:{" "}
                {state.couple.googleCalendarSync ? "연동 중" : "꺼짐"}
              </button>
            </div>
          </section>

          <section className="card-surface p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-sage-600" />
              <h2 className="text-base font-bold text-warmgray-900">
                인프라 & 외부 연동 상태
              </h2>
            </div>
            <ul className="space-y-2 text-xs text-warmgray-600">
              <li className="flex items-center justify-between">
                <span>Supabase (PostgreSQL + RLS + Realtime)</span>
                <span
                  className={cn(
                    "pill-badge",
                    supabaseEnabled
                      ? "bg-sage-100 text-sage-600"
                      : "bg-amber-50 text-amber-700"
                  )}
                >
                  {supabaseEnabled ? "연결됨" : "로컬 데모 모드 (.env 설정 가능)"}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>PWA 오프라인 캐시 & 홈 화면 설치</span>
                <span className="pill-badge bg-sage-100 text-sage-600">
                  활성화됨
                </span>
              </li>
            </ul>
          </section>
        </div>
      </div>

      {/* Privacy & Data Ownership Policy (Section 8) */}
      <section className="card-surface p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-rosewood-500" />
          <h2 className="text-base font-bold text-warmgray-900">
            데이터 소유권 및 보안 관리 (설계서 8장 정책)
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-warmgray-600">
          OUR DAYS는 초대 코드 기반 연결, 행 수준 보안(RLS), 개인·공동 영역
          분리 및 선택 동의 기반 AI 분석 원칙을 준수합니다. 언제든지 본인과
          공동 공간의 모든 기록을 JSON 파일로 내려받거나 초기화할 수 있습니다.
          커플 연결 해제 시에도 공동 추억은 먼저 백업본을 내려받은 뒤 안전하게
          정리하도록 안내합니다.
        </p>
        <div className="flex flex-wrap gap-3">
          <button onClick={handleDownloadBackup} className="btn-primary text-xs">
            <Download className="h-4 w-4" />내 데이터 전체 내려받기 (JSON)
          </button>
          <button
            onClick={() => {
              resetDemoData();
              notify("초기 샘플 데이터로 복원되었습니다.");
            }}
            className="btn-secondary text-xs"
          >
            <RotateCcw className="h-4 w-4" />
            샘플 데이터 초기화
          </button>
          <button
            onClick={() => {
              if (
                window.confirm(
                  "커플 연결을 해제 상태로 전환할까요? (데이터는 백업을 위해 삭제되지 않고 보존됩니다.)"
                )
              ) {
                disconnectCouple();
                notify("커플 연결이 해제 상태로 전환되었습니다.");
              }
            }}
            className="inline-flex items-center gap-2 rounded-2xl border border-rosewood-200 bg-rosewood-50 px-4 py-2.5 text-xs font-semibold text-rosewood-700 hover:bg-rosewood-100"
          >
            <Unlink className="h-4 w-4" />
            커플 연결 해제 절차
          </button>
        </div>
      </section>
    </div>
  );
}
