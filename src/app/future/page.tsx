"use client";

import React, { useMemo, useState } from "react";
import {
  Bot,
  CalendarClock,
  Compass,
  HeartHandshake,
  Loader2,
  Map,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { EmptyHint } from "@/components/ui/EmptyHint";
import {
  buildLocalSuggestion,
  getAssistantTitle,
  type AssistantRequest,
  type AssistantResult,
} from "@/lib/assistant";
import { HAS_SERVER, confirmDelete } from "@/lib/browser";
import { plural, t } from "@/lib/language";
import { useAppStore } from "@/lib/store";
import { cn, getTodayStr, getUpcomingEvents } from "@/lib/utils";
import type { BucketCategory, BucketStatus } from "@/types/domain";

const STATUS_META: Record<
  BucketStatus,
  { label: () => string; badge: string }
> = {
  wish: {
    label: () => t("희망", "Wish"),
    badge: "bg-cream-100 text-warmgray-700",
  },
  planning: {
    label: () => t("계획 중", "Planning"),
    badge: "bg-amber-50 text-amber-700",
  },
  in_progress: {
    label: () => t("진행 중", "In progress"),
    badge: "bg-rosewood-50 text-rosewood-600",
  },
  completed: {
    label: () => t("완료", "Done"),
    badge: "bg-sage-100 text-sage-600",
  },
};

const CAT_LABELS: Record<BucketCategory, () => string> = {
  travel: () => t("여행", "Travel"),
  living: () => t("생활", "Daily life"),
  finance: () => t("재무 · 저축", "Savings"),
  hobby: () => t("취미 · 체험", "Hobbies"),
  milestone: () => t("마일스톤", "Milestone"),
};

type AiAction = AssistantRequest["action"];

async function requestSuggestion(
  payload: AssistantRequest
): Promise<AssistantResult> {
  if (HAS_SERVER) {
    const res = await fetch("/api/ai/assistant/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const answer = await res.json();
    if (answer) return { ...answer, title: getAssistantTitle(payload.action) };
  }
  return buildLocalSuggestion(payload);
}

export default function FuturePage() {
  const {
    language,
    state,
    currentUser,
    updateCurrentUser,
    addBucketItem,
    updateBucketItem,
    deleteBucketItem,
  } = useAppStore();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<BucketCategory>("travel");
  const [targetDate, setTargetDate] = useState(getTodayStr());
  const [assigneeId, setAssigneeId] = useState<string>("both");

  // AI Assistant state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AssistantResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const avgProgress = useMemo(() => {
    if (state.bucketLists.length === 0) return 0;
    const sum = state.bucketLists.reduce((acc, b) => acc + b.progress, 0);
    return Math.round(sum / state.bucketLists.length);
  }, [state.bucketLists]);

  const completedCount = state.bucketLists.filter(
    (b) => b.status === "completed"
  ).length;

  const toggleConsent = (key: keyof typeof currentUser.aiConsent) => {
    updateCurrentUser({
      aiConsent: {
        ...currentUser.aiConsent,
        [key]: !currentUser.aiConsent[key],
      },
    });
  };

  const runAiAssistant = async (action: AiAction) => {
    setAiError(null);
    setAiLoading(true);
    try {
      const consent = currentUser.aiConsent;
      // 설계서 8장: 선택 동의한 데이터 범위만 최소화하여 서버로 전송
      const payload: AssistantRequest = {
        action,
        language,
        coupleName: state.couple.coupleName,
        startedAt: state.couple.startedAt,
        consent,
        events: consent.schedule
          ? getUpcomingEvents(
              state.events.filter(
                (e) =>
                  e.visibility === "shared" || e.ownerId === currentUser.id
              ),
              getTodayStr()
            ).map(({ event, date }) => ({
              title: event.title,
              startDate: date,
              startTime: event.startTime,
              endTime: event.endTime,
              scope: event.scope,
            }))
          : [],
        memories: consent.memories
          ? state.memories
              .filter((m) => m.visibility === "shared")
              .map((m) => ({
                title: m.title,
                date: m.date,
                locationName: m.locationName,
                tags: m.tags,
              }))
          : [],
        moods: consent.emotions
          ? state.moods
              .filter((m) => m.visibility === "shared")
              .slice(0, 6)
              .map((m) => ({ date: m.date, mood: m.mood }))
          : [],
        bucketLists: state.bucketLists.map((b) => ({
          title: b.title,
          category: b.category,
          status: b.status,
          progress: b.progress,
          targetDate: b.targetDate,
        })),
        places: state.places.map((p) => ({
          name: p.name,
          category: p.category,
          status: p.status,
        })),
      };

      setAiResult(await requestSuggestion(payload));
    } catch {
      setAiError(
        t(
          "AI 분석 중 오류가 발생했습니다.",
          "Something went wrong while making the suggestion."
        )
      );
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-rosewood-500">
          {t(
            "Our Future & AI Assistant · 우리의 미래",
            "Our Future & AI Assistant"
          )}
        </p>
        <h1 className="mt-1 font-serif text-2xl font-bold text-warmgray-900">
          {t(
            "함께 그리는 버킷리스트와 커플 어시스턴트",
            "Your bucket list and couple assistant"
          )}
        </h1>
      </div>

      {/* SECTION 1: Joint Bucket List */}
      <section className="space-y-4">
        <div className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rosewood-50 text-rosewood-600">
              <Target className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-warmgray-900">
                {t("공동 버킷리스트 달성 현황", "Bucket list progress")}
              </h2>
              <p className="text-xs text-warmgray-500">
                {t(
                  `총 ${state.bucketLists.length}개 목표 중 ${completedCount}개 완료 · 평균 진행률 ${avgProgress}%`,
                  `${completedCount} of ${plural(
                    state.bucketLists.length,
                    "goal"
                  )} done · ${avgProgress}% on average`
                )}
              </p>
            </div>
          </div>
          <div className="w-full sm:w-56">
            <div className="h-3 w-full overflow-hidden rounded-full bg-cream-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rosewood-400 to-rosewood-600 transition-all"
                style={{ width: `${avgProgress}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Bucket list cards */}
          <div className="lg:col-span-7 space-y-3">
            {state.bucketLists.length === 0 && (
              <EmptyHint>
                {t("아직 등록한 목표가 없어요.", "No goals yet.")}
              </EmptyHint>
            )}
            {state.bucketLists.map((item) => (
              <div key={item.id} className="card-surface p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="pill-badge bg-cream-100 text-warmgray-700">
                      {CAT_LABELS[item.category]()}
                    </span>
                    <span
                      className={cn(
                        "pill-badge",
                        STATUS_META[item.status].badge
                      )}
                    >
                      {STATUS_META[item.status].label()}
                    </span>
                    <span className="text-xs text-warmgray-400">
                      {t("목표일", "Target")}: {item.targetDate}
                    </span>
                  </div>
                  <button
                    onClick={() =>
                      confirmDelete(item.title) && deleteBucketItem(item.id)
                    }
                    aria-label={t(`${item.title} 삭제`, `Delete ${item.title}`)}
                    className="p-1.5 text-warmgray-400 hover:text-rosewood-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <h3 className="text-base font-bold text-warmgray-900">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="mt-1 text-xs text-warmgray-600">
                      {item.description}
                    </p>
                  )}
                </div>

                {/* Progress Slider & Status Controls */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                  <div className="flex-1 flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={item.progress}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        updateBucketItem(item.id, {
                          progress: val,
                          status:
                            val === 100
                              ? "completed"
                              : val > 0 && item.status === "wish"
                              ? "in_progress"
                              : item.status,
                        });
                      }}
                      className="w-full accent-rosewood-500"
                    />
                    <span className="text-xs font-bold text-rosewood-600 w-10 text-right">
                      {item.progress}%
                    </span>
                  </div>

                  <select
                    value={item.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value as BucketStatus;
                      updateBucketItem(item.id, {
                        status: nextStatus,
                        progress:
                          nextStatus === "completed" ? 100 : item.progress,
                      });
                    }}
                    className="rounded-xl border border-cream-300 bg-cream-50 px-2.5 py-1 text-xs font-semibold text-warmgray-700"
                  >
                    <option value="wish">{t("희망", "Wish")}</option>
                    <option value="planning">{t("계획 중", "Planning")}</option>
                    <option value="in_progress">
                      {t("진행 중", "In progress")}
                    </option>
                    <option value="completed">{t("완료", "Done")}</option>
                  </select>
                </div>
              </div>
            ))}
          </div>

          {/* Add Bucket List Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) return;
              addBucketItem({
                title: title.trim(),
                description: description.trim(),
                category,
                status: "wish",
                progress: 0,
                targetDate,
                assigneeId,
              });
              setTitle("");
              setDescription("");
            }}
            className="card-surface p-5 lg:col-span-5 space-y-3.5 h-fit"
          >
            <h2 className="text-base font-bold text-warmgray-900">
              {t("새 공동 목표 추가", "Add a shared goal")}
            </h2>
            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                {t("목표 제목", "Goal")}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t(
                  "예: 함께 하프 마라톤 완주하기",
                  "e.g. Run a half marathon"
                )}
                className="input-field mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  {t("카테고리", "Category")}
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as BucketCategory)
                  }
                  className="input-field mt-1"
                >
                  {(Object.keys(CAT_LABELS) as BucketCategory[]).map((c) => (
                    <option key={c} value={c}>
                      {CAT_LABELS[c]()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  {t("목표일", "Target date")}
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="input-field mt-1"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                {t("담당자", "Who")}
              </label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="input-field mt-1"
              >
                <option value="both">{t("💑 함께", "💑 Together")}</option>
                {state.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.avatarEmoji} {u.nickname}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                {t("상세 계획", "Plan")}
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t(
                  "어떻게 이루고 싶은지 적어보세요",
                  "How do you want to make it happen?"
                )}
                className="input-field mt-1 resize-none"
              />
            </div>
            <button type="submit" className="btn-primary w-full">
              <Plus className="h-4 w-4" />{" "}
              {t("버킷리스트 등록", "Add to bucket list")}
            </button>
          </form>
        </div>
      </section>

      {/* SECTION 2: AI Couple Assistant (Section 4.4 & Section 8 Opt-in Privacy) */}
      <section className="rounded-3xl border border-rosewood-200/80 bg-gradient-to-br from-white via-rosewood-50/40 to-sage-50/60 p-6 shadow-soft space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rosewood-500 to-rosewood-600 text-white shadow-card">
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-warmgray-900">
                {t("AI 커플 어시스턴트", "AI couple assistant")}
              </h2>
              <p className="text-xs text-warmgray-600">
                {HAS_SERVER
                  ? t(
                      "선택 동의한 데이터만 최소한으로 분석하여 두 사람에게 꼭 맞는 제안을 드립니다.",
                      "Uses only the data you allow to make suggestions that fit the two of you."
                    )
                  : t(
                      "아직 AI에 연결되지 않아, 이 기기의 기록을 정해진 틀에 넣어 제안해요. 기록은 밖으로 보내지 않아요.",
                      "AI isn't connected yet, so suggestions are made on this device from templates and your records. Nothing is sent anywhere."
                    )}
              </p>
            </div>
          </div>

          {/* Explicit Opt-in Consent Toggles */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-cream-200 bg-white/90 px-3.5 py-2.5 text-xs">
            <ShieldCheck className="h-4 w-4 text-sage-600 shrink-0" />
            <span className="font-semibold text-warmgray-700 mr-1">
              {t("AI 분석 동의:", "It may use:")}
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={currentUser.aiConsent.schedule}
                onChange={() => toggleConsent("schedule")}
              />
              {t("일정", "Schedule")}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={currentUser.aiConsent.memories}
                onChange={() => toggleConsent("memories")}
              />
              {t("공동 추억", "Shared memories")}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={currentUser.aiConsent.emotions}
                onChange={() => toggleConsent("emotions")}
              />
              {t("감정 기록(민감)", "Moods (sensitive)")}
            </label>
          </div>
        </div>

        {/* AI Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            {
              id: "free_time" as AiAction,
              label: t("만날 시간 & 데이트 제안", "Time to meet & date ideas"),
              icon: CalendarClock,
            },
            {
              id: "anniversary_message" as AiAction,
              label: t("기념일 메시지 초안", "Anniversary message draft"),
              icon: HeartHandshake,
            },
            {
              id: "trip_plan" as AiAction,
              label: t("여행 일정 초안 생성", "Trip plan draft"),
              icon: Map,
            },
            {
              id: "bucket_analysis" as AiAction,
              label: t("버킷리스트 현황 분석", "Bucket list review"),
              icon: Compass,
            },
            {
              id: "monthly_summary" as AiAction,
              label: t("지난 한 달 추억 요약", "Memories of the past month"),
              icon: Sparkles,
            },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.id}
                disabled={aiLoading}
                onClick={() => runAiAssistant(btn.id)}
                className="flex flex-col items-start gap-2 rounded-2xl border border-cream-200 bg-white p-4 text-left transition hover:border-rosewood-300 hover:shadow-xs disabled:opacity-50"
              >
                <Icon className="h-5 w-5 text-rosewood-500" />
                <span className="text-xs font-bold text-warmgray-900">
                  {btn.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* AI Output Box */}
        {aiLoading && (
          <div className="flex items-center gap-2 rounded-2xl bg-white p-5 text-sm text-warmgray-600 border border-cream-200">
            <Loader2 className="h-4 w-4 animate-spin text-rosewood-500" />
            {t(
              "동의하신 데이터를 바탕으로 맞춤 제안을 작성하고 있어요...",
              "Writing a suggestion from the data you allowed..."
            )}
          </div>
        )}

        {aiError && (
          <div className="rounded-2xl bg-rosewood-50 p-4 text-xs text-rosewood-700 border border-rosewood-200">
            {aiError}
          </div>
        )}

        {aiResult && !aiLoading && (
          <div className="rounded-2xl border border-rosewood-200 bg-white p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-warmgray-900 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 shrink-0 text-rosewood-500" />
                {aiResult.title}
              </h3>
              <span className="pill-badge bg-cream-100 text-warmgray-600 text-[10px]">
                {aiResult.mode}
              </span>
            </div>
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-warmgray-700">
              {aiResult.content}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
