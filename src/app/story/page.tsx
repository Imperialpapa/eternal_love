"use client";

import React, { Suspense, useMemo, useRef, useState } from "react";
import {
  CalendarHeart,
  Heart,
  ImagePlus,
  Lock,
  MessageCircle,
  MessageCircleHeart,
  Plus,
  Send,
  Smile,
  Sparkles,
  Trash2,
  Unlock,
} from "lucide-react";
import { EmptyHint } from "@/components/ui/EmptyHint";
import { confirmDelete } from "@/lib/browser";
import { readPhoto } from "@/lib/photo";
import { useAppStore } from "@/lib/store";
import { useTab } from "@/lib/use-tab";
import {
  MOOD_META,
  cn,
  computeAutoAnniversaries,
  formatKoreanDate,
  getNextOccurrenceDDay,
  getTodayStr,
} from "@/lib/utils";
import type { MoodType, Visibility } from "@/types/domain";

const STORY_TABS = [
  "questions",
  "mood",
  "gratitude",
  "anniversaries",
  "chat",
] as const;
type StoryTab = (typeof STORY_TABS)[number];

const STICKERS = [
  "🥰 보고 싶어!",
  "❤️ 사랑해",
  "☕ 커피 한 잔 할래?",
  "🫶 고마워 항상",
  "🎉 오늘도 수고했어!",
  "🌙 잘 자, 꿈에서 봐",
];

const MOOD_LIST: MoodType[] = [
  "happy",
  "excited",
  "calm",
  "grateful",
  "tired",
  "sad",
];

export default function StoryPage() {
  return (
    <Suspense>
      <StoryContent />
    </Suspense>
  );
}

function StoryContent() {
  const {
    state,
    currentUser,
    partnerUser,
    submitQuestionAnswer,
    setTodayMood,
    addGratitude,
    toggleGratitudeLike,
    addAnniversary,
    deleteAnniversary,
    sendMessage,
  } = useAppStore();

  const [tab, setTab] = useTab(STORY_TABS);

  // Question answer inputs keyed by questionId
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});

  // Mood form
  const today = getTodayStr();
  const [mood, setMood] = useState<MoodType>("happy");
  const [moodMessage, setMoodMessage] = useState("");
  const [moodVisibility, setMoodVisibility] = useState<Visibility>(
    currentUser.defaultVisibility
  );

  // Gratitude form
  const [gratitudeDraft, setGratitudeDraft] = useState("");

  // Anniversary form
  const [annivTitle, setAnnivTitle] = useState("");
  const [annivDate, setAnnivDate] = useState(today);
  const [annivRecurring, setAnnivRecurring] = useState(true);
  const [annivNote, setAnnivNote] = useState("");

  // Chat form
  const [chatText, setChatText] = useState("");
  const [showStickers, setShowStickers] = useState(false);
  const [chatError, setChatError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatListRef = useRef<HTMLDivElement | null>(null);

  const send = (...args: Parameters<typeof sendMessage>) => {
    sendMessage(...args);
    // 목록이 아래에서 위로 쌓이는 배치(flex-col-reverse)라 0이 맨 아래다.
    chatListRef.current?.scrollTo({ top: 0 });
  };

  const autoAnniversaries = useMemo(
    () => computeAutoAnniversaries(state.couple.startedAt),
    [state.couple.startedAt]
  );

  const visibleMoods = useMemo(
    () =>
      state.moods
        .filter((m) => m.visibility === "shared" || m.userId === currentUser.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.moods, currentUser.id]
  );

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      send("사진을 공유했어요", "image", await readPhoto(file));
      setChatError(false);
    } catch {
      setChatError(true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div
        className={cn(
          "flex-col sm:flex-row sm:items-end sm:justify-between gap-3",
          // 휴대폰에서는 대화 창이 한 화면에 들어오도록 제목을 숨긴다.
          tab === "chat" ? "hidden sm:flex" : "flex"
        )}
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-rosewood-500">
            Intimacy · 우리 이야기
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold text-warmgray-900">
            매일 부담 없이 나누는 두 사람의 마음
          </h1>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "questions", label: "오늘의 질문", icon: MessageCircleHeart },
          { id: "mood", label: "기분 & 한마디", icon: Smile },
          { id: "gratitude", label: "감사 일기", icon: Sparkles },
          { id: "anniversaries", label: "기념일 관리", icon: CalendarHeart },
          { id: "chat", label: "커플 채팅", icon: MessageCircle },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as StoryTab)}
              className={cn(
                "inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition",
                tab === item.id
                  ? "bg-rosewood-500 text-white shadow-card"
                  : "bg-white border border-cream-200 text-warmgray-600 hover:bg-cream-50"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: 오늘의 질문 */}
      {tab === "questions" && (
        <div className="space-y-4">
          {state.questions.map((q, idx) => {
            const myAns = state.answers.find(
              (a) => a.questionId === q.id && a.userId === currentUser.id
            );
            const partnerAns = state.answers.find(
              (a) => a.questionId === q.id && a.userId === partnerUser.id
            );
            const revealed = Boolean(myAns && partnerAns);
            const draft = answerDrafts[q.id] ?? "";

            return (
              <div key={q.id} className="card-surface p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="pill-badge bg-rosewood-50 text-rosewood-600">
                      {idx === 0 ? "오늘의 질문" : `질문 #${q.order}`}
                    </span>
                    <span className="text-xs text-warmgray-500">
                      {formatKoreanDate(q.date)} · {q.category}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "pill-badge",
                      revealed
                        ? "bg-sage-100 text-sage-600"
                        : "bg-cream-100 text-warmgray-600"
                    )}
                  >
                    {revealed ? (
                      <>
                        <Unlock className="h-3 w-3" /> 상호 공개 완료
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" /> 두 사람 답변 시 공개
                      </>
                    )}
                  </span>
                </div>

                <h3 className="mt-3 font-serif text-xl font-bold text-warmgray-900">
                  “{q.prompt}”
                </h3>

                {revealed ? (
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-2xl border border-cream-200 bg-cream-50/70 p-4">
                      <p className="text-xs font-bold text-warmgray-700">
                        {currentUser.avatarEmoji} {currentUser.nickname}의 답변
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-warmgray-800">
                        {myAns?.content}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-rosewood-100 bg-rosewood-50/50 p-4">
                      <p className="text-xs font-bold text-rosewood-700">
                        {partnerUser.avatarEmoji} {partnerUser.nickname}의 답변
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-warmgray-800">
                        {partnerAns?.content}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    <div className="flex flex-wrap gap-2 text-xs">
                      <span
                        className={cn(
                          "pill-badge",
                          myAns
                            ? "bg-sage-100 text-sage-600"
                            : "bg-cream-100 text-warmgray-500"
                        )}
                      >
                        {currentUser.nickname}: {myAns ? "답변 완료" : "미작성"}
                      </span>
                      <span
                        className={cn(
                          "pill-badge",
                          partnerAns
                            ? "bg-rosewood-100 text-rosewood-700"
                            : "bg-cream-100 text-warmgray-500"
                        )}
                      >
                        {partnerUser.nickname}:{" "}
                        {partnerAns ? "답변 완료 (비공개 대기)" : "미작성"}
                      </span>
                    </div>

                    {myAns ? (
                      <div className="rounded-2xl border border-cream-200 bg-cream-50 p-4">
                        <p className="text-xs font-semibold text-warmgray-500">
                          내가 제출한 답변
                        </p>
                        <p className="mt-1 text-sm text-warmgray-800">
                          {myAns.content}
                        </p>
                        <p className="mt-2 text-xs text-rosewood-600">
                          💡 <strong>시점 전환</strong> 버튼을 눌러{" "}
                          {partnerUser.nickname}님으로 답변하면 서로의 답변이
                          공개돼요.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <textarea
                          rows={3}
                          value={draft}
                          onChange={(e) =>
                            setAnswerDrafts((prev) => ({
                              ...prev,
                              [q.id]: e.target.value,
                            }))
                          }
                          placeholder={`${currentUser.nickname}님의 생각을 자유롭게 들려주세요...`}
                          className="input-field resize-none"
                        />
                        <div className="flex justify-end">
                          <button
                            onClick={() => {
                              submitQuestionAnswer(q.id, draft);
                              setAnswerDrafts((prev) => ({ ...prev, [q.id]: "" }));
                            }}
                            className="btn-primary"
                          >
                            답변 제출하기
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: 기분 & 한마디 */}
      {tab === "mood" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setTodayMood(mood, moodMessage, moodVisibility);
              setMoodMessage("");
            }}
            className="card-surface p-6 lg:col-span-5 space-y-4 h-fit"
          >
            <h2 className="text-base font-bold text-warmgray-900">
              오늘의 기분 & 한마디 기록
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {MOOD_LIST.map((m) => {
                const meta = MOOD_META[m];
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={cn(
                      "rounded-2xl border p-3 text-center transition",
                      mood === m
                        ? "border-rosewood-400 bg-rosewood-50 font-bold text-rosewood-700"
                        : "border-cream-200 bg-white text-warmgray-600 hover:bg-cream-50"
                    )}
                  >
                    <div className="text-2xl">{meta.emoji}</div>
                    <div className="mt-1 text-xs">{meta.label}</div>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                한마디 메시지
              </label>
              <textarea
                rows={3}
                value={moodMessage}
                onChange={(e) => setMoodMessage(e.target.value)}
                placeholder="상대방에게 전하고 싶은 짧은 응원이나 애정 표현을 남겨보세요."
                className="input-field mt-1 resize-none"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setMoodVisibility("shared")}
                  className={cn(
                    "rounded-xl px-3 py-1.5 font-semibold",
                    moodVisibility === "shared"
                      ? "bg-rosewood-100 text-rosewood-700"
                      : "bg-cream-100 text-warmgray-500"
                  )}
                >
                  커플 공유
                </button>
                <button
                  type="button"
                  onClick={() => setMoodVisibility("private")}
                  className={cn(
                    "rounded-xl px-3 py-1.5 font-semibold",
                    moodVisibility === "private"
                      ? "bg-warmgray-800 text-white"
                      : "bg-cream-100 text-warmgray-500"
                  )}
                >
                  나만 보기
                </button>
              </div>
              <button type="submit" className="btn-primary">
                저장하기
              </button>
            </div>
          </form>

          <div className="card-surface p-6 lg:col-span-7 space-y-3">
            <h2 className="text-base font-bold text-warmgray-900">
              날짜별 기분 타임라인
            </h2>
            {visibleMoods.length === 0 && (
              <EmptyHint>아직 남긴 기분이 없어요.</EmptyHint>
            )}
            {visibleMoods.map((entry) => {
              const author =
                state.users.find((u) => u.id === entry.userId) ?? currentUser;
              const meta = MOOD_META[entry.mood];
              return (
                <div
                  key={entry.id}
                  className="flex items-start gap-3 rounded-2xl border border-cream-200 bg-cream-50/60 p-4"
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg"
                    style={{ backgroundColor: author.avatarBg }}
                  >
                    {author.avatarEmoji}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-warmgray-900">
                        {author.nickname}
                      </span>
                      <span
                        className={cn("pill-badge border", meta.bg, meta.color)}
                      >
                        {meta.emoji} {meta.label}
                      </span>
                      {entry.visibility === "private" && (
                        <span className="pill-badge bg-warmgray-100 text-warmgray-600">
                          <Lock className="h-3 w-3" /> 개인 기록
                        </span>
                      )}
                      <span className="text-xs text-warmgray-400 ml-auto">
                        {entry.date}
                      </span>
                    </div>
                    {entry.shortMessage && (
                      <p className="mt-2 text-sm text-warmgray-700">
                        {entry.shortMessage}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: 감사 일기 */}
      {tab === "gratitude" && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addGratitude(gratitudeDraft);
              setGratitudeDraft("");
            }}
            className="card-surface p-6 space-y-3"
          >
            <h2 className="text-base font-bold text-warmgray-900">
              오늘 고마웠던 순간 남기기
            </h2>
            <textarea
              rows={3}
              value={gratitudeDraft}
              onChange={(e) => setGratitudeDraft(e.target.value)}
              placeholder={`${partnerUser.nickname}님에게 고마웠던 작은 순간을 기록해 두면 오래도록 따뜻한 힘이 됩니다.`}
              className="input-field resize-none"
            />
            <div className="flex justify-end">
              <button type="submit" className="btn-primary">
                <Sparkles className="h-4 w-4" /> 감사 일기 등록
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.gratitudes.length === 0 && (
              <EmptyHint>아직 감사 일기가 없어요.</EmptyHint>
            )}
            {state.gratitudes.map((g) => {
              const author =
                state.users.find((u) => u.id === g.authorId) ?? currentUser;
              return (
                <div
                  key={g.id}
                  className="card-surface p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-warmgray-700">
                        {author.avatarEmoji} {author.nickname}의 감사
                      </span>
                      <span className="text-xs text-warmgray-400">{g.date}</span>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-warmgray-800">
                      “{g.content}”
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <button
                      onClick={() => toggleGratitudeLike(g.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition",
                        g.likedByPartner
                          ? "bg-rosewood-100 text-rosewood-600"
                          : "bg-cream-100 text-warmgray-500 hover:bg-rosewood-50"
                      )}
                    >
                      <Heart
                        className={cn(
                          "h-3.5 w-3.5",
                          g.likedByPartner && "fill-rosewood-500"
                        )}
                      />
                      {g.likedByPartner ? "마음이 닿았어요" : "공감하기"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: 기념일 관리 */}
      {tab === "anniversaries" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="card-surface p-6">
              <h2 className="text-base font-bold text-warmgray-900">
                자동 계산 마일스톤 (100일 · N주년)
              </h2>
              <p className="text-xs text-warmgray-500 mt-1">
                만난 날({state.couple.startedAt}) 기준으로 주요 기념일을 자동
                계산합니다.
              </p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {autoAnniversaries.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-2xl border border-rosewood-100 bg-rosewood-50/40 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-warmgray-900">
                        {item.title}
                      </p>
                      <p className="text-xs text-warmgray-500">{item.date}</p>
                    </div>
                    <span className="rounded-xl bg-white px-3 py-1 text-xs font-bold text-rosewood-600 shadow-xs">
                      {item.dDay === 0
                        ? "D-DAY"
                        : item.dDay > 0
                        ? `D-${item.dDay}`
                        : `D+${Math.abs(item.dDay)}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-surface p-6">
              <h2 className="text-base font-bold text-warmgray-900">
                우리가 등록한 기념일
              </h2>
              <div className="mt-4 space-y-2.5">
                {state.anniversaries.map((item) => {
                  const { nextDate, dDay } = getNextOccurrenceDDay(
                    item.date,
                    item.isRecurringYearly
                  );
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-cream-200 bg-cream-50/50 p-4"
                    >
                      <div>
                        <p className="text-sm font-bold text-warmgray-900">
                          {item.title}
                        </p>
                        <p className="text-xs text-warmgray-500">
                          {nextDate}
                          {item.isRecurringYearly && " (매년 반복)"}
                          {item.note && ` · ${item.note}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="pill-badge bg-rosewood-50 text-rosewood-600">
                          {dDay === 0
                            ? "D-DAY"
                            : dDay > 0
                            ? `D-${dDay}`
                            : `D+${Math.abs(dDay)}`}
                        </span>
                        <button
                          onClick={() =>
                            confirmDelete(item.title) && deleteAnniversary(item.id)
                          }
                          className="rounded-lg p-1.5 text-warmgray-400 hover:bg-rosewood-50 hover:text-rosewood-600"
                          title="삭제"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!annivTitle.trim()) return;
              addAnniversary({
                title: annivTitle.trim(),
                date: annivDate,
                isRecurringYearly: annivRecurring,
                note: annivNote.trim(),
              });
              setAnnivTitle("");
              setAnnivNote("");
            }}
            className="card-surface p-6 lg:col-span-5 space-y-4 h-fit"
          >
            <h2 className="text-base font-bold text-warmgray-900">
              새 기념일 추가
            </h2>
            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                기념일 이름
              </label>
              <input
                type="text"
                required
                value={annivTitle}
                onChange={(e) => setAnnivTitle(e.target.value)}
                placeholder="예: 첫 해외여행 기념일"
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                날짜
              </label>
              <input
                type="date"
                required
                value={annivDate}
                onChange={(e) => setAnnivDate(e.target.value)}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                메모
              </label>
              <input
                type="text"
                value={annivNote}
                onChange={(e) => setAnnivNote(e.target.value)}
                placeholder="기억해 두고 싶은 짧은 메모"
                className="input-field mt-1"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-warmgray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={annivRecurring}
                onChange={(e) => setAnnivRecurring(e.target.checked)}
                className="rounded border-cream-300 text-rosewood-500"
              />
              매년 반복
            </label>
            <button type="submit" className="btn-primary w-full">
              <Plus className="h-4 w-4" /> 기념일 등록
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: 커플 채팅 */}
      {tab === "chat" && (
        <div className="card-surface overflow-hidden flex flex-col h-[max(22rem,calc(100dvh-22rem))] lg:h-[600px]">
          <div className="flex items-center justify-between border-b border-cream-200 px-5 py-3.5 bg-cream-50/70">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full text-base"
                style={{ backgroundColor: partnerUser.avatarBg }}
              >
                {partnerUser.avatarEmoji}
              </span>
              <div>
                <p className="text-sm font-bold text-warmgray-900">
                  {partnerUser.nickname}님과의 사적인 대화
                </p>
                <p className="text-[11px] text-sage-600">
                  이 기기에만 저장되는 대화예요
                </p>
              </div>
            </div>
          </div>

          <div
            ref={chatListRef}
            className="flex flex-1 flex-col-reverse overflow-y-auto bg-cream-50/30"
          >
            <div className="space-y-3 p-5">
            {state.messages.length === 0 && (
              <EmptyHint>첫 메시지를 보내 보세요.</EmptyHint>
            )}
            {state.messages.map((msg) => {
              const isMine = msg.senderId === currentUser.id;
              const sender =
                state.users.find((u) => u.id === msg.senderId) ?? currentUser;
              return (
                <div
                  key={msg.id}
                  className={cn(
                    "flex items-end gap-2",
                    isMine ? "justify-end" : "justify-start"
                  )}
                >
                  {!isMine && (
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm"
                      style={{ backgroundColor: sender.avatarBg }}
                    >
                      {sender.avatarEmoji}
                    </span>
                  )}
                  <div
                    className={cn(
                      "max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-xs",
                      msg.type === "sticker"
                        ? "bg-rosewood-50 border border-rosewood-200 text-rosewood-800 text-base font-semibold"
                        : isMine
                        ? "bg-rosewood-500 text-white rounded-br-sm"
                        : "bg-white border border-cream-200 text-warmgray-800 rounded-bl-sm"
                    )}
                  >
                    {msg.attachmentUrl && (
                      <img
                        src={msg.attachmentUrl}
                        alt="첨부 이미지"
                        className="mb-2 max-h-56 rounded-xl object-cover"
                      />
                    )}
                    <p>{msg.content}</p>
                  </div>
                </div>
              );
            })}
            </div>
          </div>

          {chatError && (
            <p role="alert" className="bg-rosewood-50 px-4 py-2 text-xs text-rosewood-700">
              이 사진은 열 수 없는 형식이에요. JPG나 PNG 사진을 골라 주세요.
            </p>
          )}

          {/* Sticker Tray */}
          {showStickers && (
            <div className="border-t border-cream-200 bg-cream-50 px-4 py-2.5 flex flex-wrap gap-2">
              {STICKERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    send(s, "sticker");
                    setShowStickers(false);
                  }}
                  className="rounded-full border border-rosewood-200 bg-white px-3 py-1.5 text-xs font-medium text-warmgray-800 hover:bg-rosewood-50"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(chatText, "text");
              setChatText("");
            }}
            className="border-t border-cream-200 bg-white p-3 flex items-center gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoUpload}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl p-2.5 text-warmgray-500 hover:bg-cream-100"
              aria-label="사진 첨부"
            >
              <ImagePlus className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowStickers((v) => !v)}
              className="rounded-xl p-2.5 text-warmgray-500 hover:bg-cream-100"
              aria-label="이모티콘 스티커"
            >
              <Smile className="h-5 w-5" />
            </button>
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder={`${partnerUser.nickname}님에게 메시지 보내기...`}
              className="input-field"
            />
            <button
              type="submit"
              aria-label="보내기"
              className="btn-primary shrink-0"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
