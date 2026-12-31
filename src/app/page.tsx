"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Heart,
  Images,
  Lock,
  MapPin,
  MessageCircleHeart,
  Send,
  Sparkles,
  Unlock,
  Wallet,
} from "lucide-react";
import { EmptyHint } from "@/components/ui/EmptyHint";
import { Photo } from "@/components/ui/Photo";
import { t } from "@/lib/language";
import { describeQuestion, getTodayQuestion } from "@/lib/questions";
import { useAppStore } from "@/lib/store";
import {
  MOOD_META,
  cn,
  computeAutoAnniversaries,
  computeSettlement,
  formatKRW,
  formatLongDate,
  formatShortDate,
  getDaysTogether,
  getTodayStr,
  getUpcomingEvents,
} from "@/lib/utils";
import type { MoodType } from "@/types/domain";

const MOOD_LIST: MoodType[] = [
  "happy",
  "excited",
  "calm",
  "grateful",
  "tired",
  "sad",
];

export default function HomePage() {
  const {
    state,
    currentUser,
    partnerUser,
    setTodayMood,
    submitQuestionAnswer,
  } = useAppStore();

  const today = getTodayStr();
  const daysTogether = getDaysTogether(state.couple.startedAt);

  // Today's moods
  const myTodayMood = state.moods.find(
    (m) => m.userId === currentUser.id && m.date === today
  );
  const partnerTodayMood = state.moods.find(
    (m) =>
      m.userId === partnerUser.id &&
      m.date === today &&
      m.visibility === "shared"
  );

  const [selectedMood, setSelectedMood] = useState<MoodType>(
    myTodayMood?.mood ?? "happy"
  );
  const [moodNote, setMoodNote] = useState(myTodayMood?.shortMessage ?? "");
  const [moodSaved, setMoodSaved] = useState(false);

  // Today's question
  const todayQuestion = getTodayQuestion(state, today);
  const myAnswer = state.answers.find(
    (a) => a.questionId === todayQuestion?.id && a.userId === currentUser.id
  );
  const partnerAnswer = state.answers.find(
    (a) => a.questionId === todayQuestion?.id && a.userId === partnerUser.id
  );
  const bothAnswered = Boolean(
    myAnswer && partnerAnswer && !partnerAnswer.hidden
  );
  const [quickAnswer, setQuickAnswer] = useState("");

  // Next auto anniversary
  const nextMilestone = useMemo(() => {
    const autos = computeAutoAnniversaries(state.couple.startedAt);
    return autos.find((a) => a.dDay >= 0) ?? autos[0];
  }, [state.couple.startedAt]);

  // Upcoming visible events
  const upcomingEvents = useMemo(() => {
    const visible = state.events.filter(
      (e) => e.visibility === "shared" || e.ownerId === currentUser.id
    );
    return getUpcomingEvents(visible, today).slice(0, 4);
  }, [state.events, today, currentUser.id]);

  // Visible memories & "작년 오늘" time travel
  const visibleMemories = useMemo(() => {
    return state.memories
      .filter(
        (m) => m.visibility === "shared" || m.authorId === currentUser.id
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.memories, currentUser.id]);

  const timeTravelMemory = useMemo(() => {
    const mmdd = today.slice(5);
    return visibleMemories.find(
      (m) => m.date.slice(5) === mmdd && m.date.slice(0, 4) !== today.slice(0, 4)
    );
  }, [visibleMemories, today]);

  // Settlement & Place proposal counts
  const settlement = useMemo(
    () => computeSettlement(state.expenses, state.users[0].id, state.users[1].id),
    [state.expenses, state.users]
  );
  const pendingPlacesCount = state.places.filter(
    (p) => p.status === "proposed" && p.proposedBy !== currentUser.id
  ).length;

  const handleSaveMood = (e: React.FormEvent) => {
    e.preventDefault();
    setTodayMood(selectedMood, moodNote, "shared");
    setMoodSaved(true);
    setTimeout(() => setMoodSaved(false), 2000);
  };

  const handleSubmitQuickAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todayQuestion || !quickAnswer.trim()) return;
    submitQuestionAnswer(todayQuestion.id, quickAnswer);
    setQuickAnswer("");
  };

  return (
    <div className="space-y-6">
      {/* Hero Couple Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-rosewood-100 bg-gradient-to-br from-rosewood-50 via-white to-cream-100 p-6 sm:p-8 shadow-soft">
        <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-rosewood-200/35 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-sage-200/35 blur-2xl" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-rosewood-500 uppercase">
              {formatLongDate(today)} · Together, Every Day.
            </p>
            <h1 className="mt-1.5 font-serif text-2xl sm:text-3xl font-bold text-warmgray-900">
              {state.couple.coupleName}
            </h1>
            <p className="mt-2 text-sm text-warmgray-600">
              {t("두 사람이 함께 걸어온 지 ", "")}
              <span className="font-bold text-rosewood-600">
                {t(`${daysTogether}일`, `Day ${daysTogether}`)}
              </span>
              {t(
                "째 · 오늘도 다정한 하루를 기록해 보세요.",
                " of your journey together · Write down a little of today."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {nextMilestone && (
              <Link
                href="/story?tab=anniversaries"
                className="flex items-center gap-3 rounded-2xl border border-rosewood-200/80 bg-white/90 px-4 py-3 shadow-xs transition hover:border-rosewood-300"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rosewood-500 text-white font-bold text-xs">
                  {nextMilestone.dDay === 0
                    ? "D-DAY"
                    : `D-${nextMilestone.dDay}`}
                </div>
                <div>
                  <p className="text-xs text-warmgray-500">
                    {t("다가오는 기념일", "Next milestone")}
                  </p>
                  <p className="text-sm font-bold text-warmgray-900">
                    {nextMilestone.title}
                  </p>
                </div>
              </Link>
            )}
          </div>
        </div>

        {/* Quick Status Strip */}
        <div className="relative mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link
            href="/calendar"
            className="rounded-2xl bg-white/80 border border-cream-200/80 p-3 hover:bg-white transition"
          >
            <div className="flex items-center gap-2 text-xs text-warmgray-500">
              <CalendarDays className="h-3.5 w-3.5 text-rosewood-500" />
              {t("다가오는 일정", "Upcoming events")}
            </div>
            <p className="mt-1 text-lg font-bold text-warmgray-900">
              {upcomingEvents.length}
              {t("건", "")}
            </p>
          </Link>

          <Link
            href="/places"
            className="rounded-2xl bg-white/80 border border-cream-200/80 p-3 hover:bg-white transition"
          >
            <div className="flex items-center gap-2 text-xs text-warmgray-500">
              <MapPin className="h-3.5 w-3.5 text-sage-600" />
              {t("제안된 장소", "Suggested places")}
            </div>
            <p className="mt-1 text-lg font-bold text-warmgray-900">
              {pendingPlacesCount > 0
                ? t(
                    `${pendingPlacesCount}곳 확인 대기`,
                    `${pendingPlacesCount} to review`
                  )
                : t(`${state.places.length}곳`, `${state.places.length}`)}
            </p>
          </Link>

          <Link
            href="/living"
            className="rounded-2xl bg-white/80 border border-cream-200/80 p-3 hover:bg-white transition"
          >
            <div className="flex items-center gap-2 text-xs text-warmgray-500">
              <Wallet className="h-3.5 w-3.5 text-amber-600" />
              {t("미정산 지출", "To settle")}
            </div>
            <p className="mt-1 text-lg font-bold text-warmgray-900">
              {settlement.transferAmount > 0
                ? formatKRW(settlement.transferAmount)
                : t("정산 완료", "All settled")}
            </p>
          </Link>

          <Link
            href="/memories"
            className="rounded-2xl bg-white/80 border border-cream-200/80 p-3 hover:bg-white transition"
          >
            <div className="flex items-center gap-2 text-xs text-warmgray-500">
              <Images className="h-3.5 w-3.5 text-rosewood-500" />
              {t("쌓인 추억", "Memories saved")}
            </div>
            <p className="mt-1 text-lg font-bold text-warmgray-900">
              {visibleMemories.length}
              {t("개", "")}
            </p>
          </Link>
        </div>
      </section>

      {/* Main 2-Column Grid: Mood + Today's Question */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Today's Mood & Short Message */}
        <section className="card-surface p-6 lg:col-span-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Heart className="h-5 w-5 text-rosewood-500" />
                <h2 className="text-base font-bold text-warmgray-900">
                  {t("오늘의 기분 & 한마디", "Today's mood & note")}
                </h2>
              </div>
              <Link
                href="/story?tab=mood"
                className="flex shrink-0 items-center gap-1 text-xs font-semibold text-rosewood-600 hover:underline"
              >
                {t("기록 보기", "History")}{" "}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Partner's Mood Card */}
            <div className="mt-4 rounded-2xl border border-cream-200 bg-cream-50/80 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full text-base"
                    style={{ backgroundColor: partnerUser.avatarBg }}
                  >
                    {partnerUser.avatarEmoji}
                  </span>
                  <div>
                    <p className="text-xs font-bold text-warmgray-900">
                      {t(
                        `${partnerUser.nickname}님의 오늘`,
                        `${partnerUser.nickname}'s day`
                      )}
                    </p>
                    <p className="text-[11px] text-warmgray-500">
                      {partnerTodayMood
                        ? MOOD_META[partnerTodayMood.mood].label()
                        : t(
                            "아직 오늘의 기분을 남기지 않았어요",
                            "No mood shared yet today"
                          )}
                    </p>
                  </div>
                </div>
                {partnerTodayMood && (
                  <span
                    className={cn(
                      "pill-badge border",
                      MOOD_META[partnerTodayMood.mood].bg,
                      MOOD_META[partnerTodayMood.mood].color
                    )}
                  >
                    {MOOD_META[partnerTodayMood.mood].emoji}{" "}
                    {MOOD_META[partnerTodayMood.mood].label()}
                  </span>
                )}
              </div>
              {partnerTodayMood?.shortMessage && (
                <p className="mt-3 rounded-xl bg-white px-3.5 py-2.5 text-sm text-warmgray-800 border border-cream-200/70">
                  “{partnerTodayMood.shortMessage}”
                </p>
              )}
            </div>

            {/* My Mood Picker */}
            <form onSubmit={handleSaveMood} className="mt-4 space-y-3">
              <p className="text-xs font-semibold text-warmgray-600">
                {t(
                  `${currentUser.nickname}님의 지금 기분은 어떤가요?`,
                  `How are you feeling, ${currentUser.nickname}?`
                )}
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {MOOD_LIST.map((m) => {
                  const meta = MOOD_META[m];
                  const active = selectedMood === m;
                  return (
                    <button
                      type="button"
                      key={m}
                      onClick={() => setSelectedMood(m)}
                      className={cn(
                        "flex flex-col items-center justify-center rounded-2xl border py-2.5 px-1 text-xs transition",
                        active
                          ? "border-rosewood-400 bg-rosewood-50 text-rosewood-700 font-bold shadow-xs"
                          : "border-cream-200 bg-white text-warmgray-600 hover:bg-cream-50"
                      )}
                    >
                      <span className="text-lg">{meta.emoji}</span>
                      <span className="mt-0.5 text-[11px]">{meta.label()}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={moodNote}
                  onChange={(e) => setMoodNote(e.target.value)}
                  placeholder={t("짧은 한마디", "A short note")}
                  className="input-field"
                />
                <button type="submit" className="btn-primary shrink-0">
                  <Send className="h-4 w-4" />
                  {t("남기기", "Share")}
                </button>
              </div>
              {moodSaved && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-sage-600">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t(
                    "오늘의 기분과 한마디가 공유되었습니다.",
                    "Your mood and note are shared."
                  )}
                </p>
              )}
            </form>
          </div>
        </section>

        {/* Today's Question Card */}
        <section className="card-surface p-6 lg:col-span-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageCircleHeart className="h-5 w-5 text-rosewood-500" />
                <h2 className="text-base font-bold text-warmgray-900">
                  {t("오늘의 질문", "Today's question")} #{todayQuestion?.order}
                </h2>
              </div>
              <span
                className={cn(
                  "pill-badge",
                  bothAnswered
                    ? "bg-sage-100 text-sage-600"
                    : "bg-rosewood-50 text-rosewood-600"
                )}
              >
                {bothAnswered ? (
                  <>
                    <Unlock className="h-3 w-3" />{" "}
                    {t("서로의 답변 공개됨", "Both answers open")}
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />{" "}
                    {t("둘 다 답변 시 공개", "Opens when both answer")}
                  </>
                )}
              </span>
            </div>

            {todayQuestion && (
              <div className="mt-4 rounded-2xl bg-gradient-to-br from-cream-100/90 to-rosewood-50/40 p-5 border border-cream-200">
                <p className="text-[11px] font-semibold text-rosewood-500">
                  {describeQuestion(todayQuestion).category}
                </p>
                <p className="mt-1.5 font-serif text-lg font-semibold leading-snug text-warmgray-900">
                  “{describeQuestion(todayQuestion).prompt}”
                </p>
              </div>
            )}

            <div className="mt-4 space-y-3">
              {bothAnswered ? (
                <div className="space-y-2.5">
                  <div className="rounded-2xl border border-cream-200 bg-white p-3.5">
                    <p className="text-xs font-bold text-warmgray-700">
                      {currentUser.avatarEmoji}{" "}
                      {t(
                        `${currentUser.nickname}의 답변`,
                        `${currentUser.nickname}'s answer`
                      )}
                    </p>
                    <p className="mt-1 text-sm text-warmgray-800">
                      {myAnswer?.content}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-rosewood-100 bg-rosewood-50/50 p-3.5">
                    <p className="text-xs font-bold text-rosewood-700">
                      {partnerUser.avatarEmoji}{" "}
                      {t(
                        `${partnerUser.nickname}의 답변`,
                        `${partnerUser.nickname}'s answer`
                      )}
                    </p>
                    <p className="mt-1 text-sm text-warmgray-800">
                      {partnerAnswer?.content}
                    </p>
                  </div>
                </div>
              ) : myAnswer ? (
                <div className="rounded-2xl border border-cream-200 bg-cream-50 p-4 text-sm text-warmgray-600">
                  <p className="font-semibold text-warmgray-900">
                    {t("내 답변을 제출했어요!", "Your answer is in!")}
                  </p>
                  <p className="mt-1 text-xs">
                    {partnerAnswer
                      ? t(
                          `인터넷에 연결되면 ${partnerUser.nickname}님의 답변이 열려요.`,
                          `${partnerUser.nickname}'s answer opens once you're online.`
                        )
                      : t(
                          `${partnerUser.nickname}님이 답변을 완료하면 서로의 이야기가 자동으로 열립니다.`,
                          `You'll see each other's answers as soon as ${partnerUser.nickname} answers.`
                        )}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmitQuickAnswer} className="space-y-2.5">
                  {partnerAnswer && (
                    <p className="text-xs font-medium text-rosewood-600">
                      ✨{" "}
                      {t(
                        `${partnerUser.nickname}님이 이미 답변을 작성했어요! 지금 답변하면 바로 확인할 수 있어요.`,
                        `${partnerUser.nickname} has already answered! Answer now to see it.`
                      )}
                    </p>
                  )}
                  <textarea
                    rows={3}
                    value={quickAnswer}
                    onChange={(e) => setQuickAnswer(e.target.value)}
                    placeholder={t(
                      "솔직한 오늘의 마음을 적어보세요...",
                      "Write what's on your mind..."
                    )}
                    className="input-field resize-none"
                  />
                  <div className="flex items-center justify-between">
                    <Link
                      href="/story"
                      className="text-xs text-warmgray-500 hover:text-rosewood-600"
                    >
                      {t("지난 질문 아카이브 보기", "Past questions")}
                    </Link>
                    <button type="submit" className="btn-primary">
                      {t("답변 제출하고 공개하기", "Submit answer")}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Bottom 2-Column Grid: Upcoming Events + Recent Memories & Time Travel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upcoming Schedule */}
        <section className="card-surface p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-rosewood-500" />
              <h2 className="text-base font-bold text-warmgray-900">
                {t("다가오는 일정", "Upcoming events")}
              </h2>
            </div>
            <Link
              href="/calendar"
              className="flex shrink-0 items-center gap-1 text-xs font-semibold text-rosewood-600 hover:underline"
            >
              {t("캘린더 열기", "Open calendar")}{" "}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {upcomingEvents.length === 0 ? (
              <p className="py-8 text-center text-sm text-warmgray-400">
                {t("예정된 일정이 없습니다.", "Nothing planned yet.")}
              </p>
            ) : (
              upcomingEvents.map(({ event: ev, date }) => (
                <Link
                  key={ev.id}
                  href="/calendar"
                  className="flex items-start gap-3 rounded-2xl border border-cream-200/80 bg-cream-50/50 p-3.5 transition hover:bg-cream-50"
                >
                  <div
                    className={cn(
                      "mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full",
                      ev.scope === "shared" ? "bg-rosewood-500" : "bg-sage-500"
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-warmgray-500">
                        {formatShortDate(date)}
                        {!ev.allDay && ` · ${ev.startTime}`}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          ev.scope === "shared"
                            ? "bg-rosewood-100 text-rosewood-700"
                            : "bg-sage-100 text-sage-600"
                        )}
                      >
                        {ev.scope === "shared"
                          ? t("공동", "Shared")
                          : t("개인", "Personal")}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-warmgray-900 truncate">
                      {ev.title}
                    </p>
                    {ev.location && (
                      <p className="mt-0.5 text-xs text-warmgray-500 truncate">
                        📍 {ev.location}
                      </p>
                    )}
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* Recent Memories + Time Travel */}
        <section className="card-surface p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Images className="h-5 w-5 shrink-0 text-rosewood-500" />
              <h2 className="text-base font-bold text-warmgray-900">
                {t(
                  "최근 추억 & 우리의 시간 여행",
                  "Recent memories & time travel"
                )}
              </h2>
            </div>
            <Link
              href="/memories"
              className="flex shrink-0 items-center gap-1 text-xs font-semibold text-rosewood-600 hover:underline"
            >
              {t("추억 앨범", "Memories")}{" "}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Time Travel Highlight (Section 4.1) */}
          {timeTravelMemory && (
            <Link
              href="/memories?tab=timetravel"
              className="mt-4 flex flex-col sm:flex-row items-center gap-4 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/80 via-rosewood-50/50 to-cream-50 p-3.5 transition hover:shadow-xs"
            >
              {timeTravelMemory.photos[0] && (
                <Photo
                  src={timeTravelMemory.photos[0]}
                  alt={timeTravelMemory.title}
                  className="h-24 w-full sm:w-32 rounded-xl object-cover shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  {t(
                    "우리의 시간 여행 · 과거의 오늘",
                    "Time travel · On this day"
                  )}
                </span>
                <p className="mt-1 text-sm font-bold text-warmgray-900">
                  {timeTravelMemory.title}
                </p>
                <p className="mt-0.5 text-xs text-warmgray-600 line-clamp-2">
                  {timeTravelMemory.content}
                </p>
                <p className="mt-1.5 flex items-center gap-2 text-[11px] text-warmgray-500">
                  <Clock className="h-3 w-3" />
                  {timeTravelMemory.date} · {timeTravelMemory.locationName}
                </p>
              </div>
            </Link>
          )}

          {/* Recent Memory Grid */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibleMemories.length === 0 && (
              <EmptyHint>
                {t(
                  "아직 기록한 추억이 없어요. 첫 추억을 남겨 보세요.",
                  "No memories yet. Save your first one."
                )}
              </EmptyHint>
            )}
            {visibleMemories.slice(0, 2).map((mem) => (
              <Link
                key={mem.id}
                href="/memories"
                className="group overflow-hidden rounded-2xl border border-cream-200 bg-white transition hover:shadow-card"
              >
                {mem.photos[0] && (
                  <div className="aspect-[16/10] overflow-hidden bg-cream-100">
                    <Photo
                      src={mem.photos[0]}
                      alt={mem.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                )}
                <div className="p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-warmgray-500">
                    <span>{mem.date}</span>
                    <span>
                      {MOOD_META[mem.emotion].emoji}{" "}
                      {MOOD_META[mem.emotion].label()}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-warmgray-900 truncate">
                    {mem.title}
                  </p>
                  <p className="mt-0.5 text-xs text-warmgray-500 truncate">
                    📍 {mem.locationName}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
