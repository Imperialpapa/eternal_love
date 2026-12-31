"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarHeart,
  Clock,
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
import { Photo } from "@/components/ui/Photo";
import { confirmDelete } from "@/lib/browser";
import { getAnniversaryTitle } from "@/lib/initial-state";
import { t } from "@/lib/language";
import { readPhoto } from "@/lib/photo";
import { describeQuestion } from "@/lib/questions";
import { useAppStore } from "@/lib/store";
import { isUnsent } from "@/lib/sync/records";
import { useIsDisconnected } from "@/lib/sync/status";
import { useTab } from "@/lib/use-tab";
import {
  MOOD_META,
  cn,
  computeAutoAnniversaries,
  formatLongDate,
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

/** 한 번에 보여 주는 메시지 수. 수천 개를 모두 그리면 글자를 칠 때마다 느려진다. */
const MESSAGES_PER_PAGE = 100;

const getStickers = () => [
  t("🥰 보고 싶어!", "🥰 I miss you!"),
  t("❤️ 사랑해", "❤️ I love you"),
  t("☕ 커피 한 잔 할래?", "☕ Coffee together?"),
  t("🫶 고마워 항상", "🫶 Thank you, always"),
  t("🎉 오늘도 수고했어!", "🎉 You did great today!"),
  t("🌙 잘 자, 꿈에서 봐", "🌙 Good night, see you in my dreams"),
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
    markChatRead,
  } = useAppStore();
  const isDisconnected = useIsDisconnected();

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
  const [messagesShown, setMessagesShown] = useState(MESSAGES_PER_PAGE);
  const [chatError, setChatError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatListRef = useRef<HTMLDivElement | null>(null);

  const send = (...args: Parameters<typeof sendMessage>) => {
    sendMessage(...args);
    // 목록이 아래에서 위로 쌓이는 배치(flex-col-reverse)라 0이 맨 아래다.
    chatListRef.current?.scrollTo({ top: 0 });
  };

  // 대화를 보고 있는 동안에는 새 메시지 알림을 쌓지 않는다.
  useEffect(() => {
    if (tab === "chat") markChatRead();
  }, [tab, state.notifications, markChatRead]);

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
      send("", "image", await readPhoto(file));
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
            {t("Intimacy · 우리 이야기", "Our Story")}
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold text-warmgray-900">
            {t(
              "매일 부담 없이 나누는 두 사람의 마음",
              "A little of your hearts, every day"
            )}
          </h1>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          {
            id: "questions",
            label: t("오늘의 질문", "Today's question"),
            icon: MessageCircleHeart,
          },
          { id: "mood", label: t("기분 & 한마디", "Mood & note"), icon: Smile },
          {
            id: "gratitude",
            label: t("감사 일기", "Gratitude"),
            icon: Sparkles,
          },
          {
            id: "anniversaries",
            label: t("기념일 관리", "Anniversaries"),
            icon: CalendarHeart,
          },
          { id: "chat", label: t("커플 채팅", "Chat"), icon: MessageCircle },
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
          {state.questions.map((q) => {
            const myAns = state.answers.find(
              (a) => a.questionId === q.id && a.userId === currentUser.id
            );
            const partnerAns = state.answers.find(
              (a) => a.questionId === q.id && a.userId === partnerUser.id
            );
            const revealed = Boolean(myAns && partnerAns && !partnerAns.hidden);
            const draft = answerDrafts[q.id] ?? "";
            const { category, prompt } = describeQuestion(q);

            return (
              <div key={q.id} className="card-surface p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="pill-badge shrink-0 bg-rosewood-50 text-rosewood-600">
                      {q.date === today
                        ? t("오늘의 질문", "Today's question")
                        : t(`질문 #${q.order}`, `Question #${q.order}`)}
                    </span>
                    <span className="text-xs text-warmgray-500">
                      {formatLongDate(q.date)} · {category}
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
                        <Unlock className="h-3 w-3" />{" "}
                        {t("상호 공개 완료", "Both answers open")}
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" />{" "}
                        {t("두 사람 답변 시 공개", "Opens when both answer")}
                      </>
                    )}
                  </span>
                </div>

                <h3 className="mt-3 font-serif text-xl font-bold text-warmgray-900">
                  “{prompt}”
                </h3>

                {revealed ? (
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-2xl border border-cream-200 bg-cream-50/70 p-4">
                      <p className="text-xs font-bold text-warmgray-700">
                        {currentUser.avatarEmoji}{" "}
                        {t(
                          `${currentUser.nickname}의 답변`,
                          `${currentUser.nickname}'s answer`
                        )}
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-warmgray-800">
                        {myAns?.content}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-rosewood-100 bg-rosewood-50/50 p-4">
                      <p className="text-xs font-bold text-rosewood-700">
                        {partnerUser.avatarEmoji}{" "}
                        {t(
                          `${partnerUser.nickname}의 답변`,
                          `${partnerUser.nickname}'s answer`
                        )}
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
                        {currentUser.nickname}:{" "}
                        {myAns
                          ? t("답변 완료", "Answered")
                          : t("미작성", "Not yet")}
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
                        {partnerAns
                          ? t(
                              "답변 완료 (비공개 대기)",
                              "Answered (hidden for now)"
                            )
                          : t("미작성", "Not yet")}
                      </span>
                    </div>

                    {myAns ? (
                      <div className="rounded-2xl border border-cream-200 bg-cream-50 p-4">
                        <p className="text-xs font-semibold text-warmgray-500">
                          {t("내가 제출한 답변", "Your answer")}
                        </p>
                        <p className="mt-1 text-sm text-warmgray-800">
                          {myAns.content}
                        </p>
                        {!state.sync ? (
                          <p className="mt-2 text-xs text-rosewood-600">
                            💡 {t("", "Tap ")}
                            <strong>{t("시점 전환", "Switch person")}</strong>
                            {t(
                              ` 버튼을 눌러 ${partnerUser.nickname}님으로 답변하면 서로의 답변이 공개돼요.`,
                              ` and answer as ${partnerUser.nickname} to open both answers.`
                            )}
                          </p>
                        ) : (
                          partnerAns && (
                            <p className="mt-2 text-xs text-rosewood-600">
                              {t(
                                `인터넷에 연결되면 ${partnerUser.nickname}님의 답변이 열려요.`,
                                `${partnerUser.nickname}'s answer opens once you're online.`
                              )}
                            </p>
                          )
                        )}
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
                          placeholder={t(
                            `${currentUser.nickname}님의 생각을 자유롭게 들려주세요...`,
                            `What do you think, ${currentUser.nickname}?`
                          )}
                          className="input-field resize-none"
                        />
                        <div className="flex justify-end">
                          <button
                            onClick={() => {
                              submitQuestionAnswer(q.id, draft);
                              setAnswerDrafts((prev) => ({
                                ...prev,
                                [q.id]: "",
                              }));
                            }}
                            className="btn-primary"
                          >
                            {t("답변 제출하기", "Submit answer")}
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
              {t("오늘의 기분 & 한마디 기록", "Today's mood & note")}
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
                    <div className="mt-1 text-xs">{meta.label()}</div>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                {t("한마디 메시지", "Short note")}
              </label>
              <textarea
                rows={3}
                value={moodMessage}
                onChange={(e) => setMoodMessage(e.target.value)}
                placeholder={t(
                  "상대방에게 전하고 싶은 짧은 응원이나 애정 표현을 남겨보세요.",
                  "Leave a few words of support or love for your partner."
                )}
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
                  {t("커플 공유", "Both of us")}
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
                  {t("나만 보기", "Only me")}
                </button>
              </div>
              <button type="submit" className="btn-primary">
                {t("저장하기", "Save")}
              </button>
            </div>
          </form>

          <div className="card-surface p-6 lg:col-span-7 space-y-3">
            <h2 className="text-base font-bold text-warmgray-900">
              {t("날짜별 기분 타임라인", "Mood timeline")}
            </h2>
            {visibleMoods.length === 0 && (
              <EmptyHint>
                {t("아직 남긴 기분이 없어요.", "No moods yet.")}
              </EmptyHint>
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
                        {meta.emoji} {meta.label()}
                      </span>
                      {entry.visibility === "private" && (
                        <span className="pill-badge bg-warmgray-100 text-warmgray-600">
                          <Lock className="h-3 w-3" />{" "}
                          {t("개인 기록", "Only me")}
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
              {t(
                "오늘 고마웠던 순간 남기기",
                "What are you grateful for today?"
              )}
            </h2>
            <textarea
              rows={3}
              value={gratitudeDraft}
              onChange={(e) => setGratitudeDraft(e.target.value)}
              placeholder={t(
                `${partnerUser.nickname}님에게 고마웠던 작은 순간을 기록해 두면 오래도록 따뜻한 힘이 됩니다.`,
                `Write down a small thing you're grateful to ${partnerUser.nickname} for. It will keep you both warm for a long time.`
              )}
              className="input-field resize-none"
            />
            <div className="flex justify-end">
              <button type="submit" className="btn-primary">
                <Sparkles className="h-4 w-4" />{" "}
                {t("감사 일기 등록", "Save note")}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.gratitudes.length === 0 && (
              <EmptyHint>
                {t("아직 감사 일기가 없어요.", "No gratitude notes yet.")}
              </EmptyHint>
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
                        {author.avatarEmoji}{" "}
                        {t(
                          `${author.nickname}의 감사`,
                          `From ${author.nickname}`
                        )}
                      </span>
                      <span className="text-xs text-warmgray-400">
                        {g.date}
                      </span>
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
                      {g.likedByPartner
                        ? t("마음이 닿았어요", "It touched my heart")
                        : t("공감하기", "Send love")}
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
                {t(
                  "자동 계산 마일스톤 (100일 · N주년)",
                  "Automatic milestones (100 days · every year)"
                )}
              </h2>
              <p className="text-xs text-warmgray-500 mt-1">
                {t(
                  `만난 날(${state.couple.startedAt}) 기준으로 주요 기념일을 자동 계산합니다.`,
                  `Counted from the day you met (${state.couple.startedAt}).`
                )}
              </p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {autoAnniversaries.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-rosewood-100 bg-rosewood-50/40 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-warmgray-900">
                        {item.title}
                      </p>
                      <p className="text-xs text-warmgray-500">{item.date}</p>
                    </div>
                    <span className="shrink-0 rounded-xl bg-white px-3 py-1 text-xs font-bold text-rosewood-600 shadow-xs">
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
                {t("우리가 등록한 기념일", "Anniversaries we added")}
              </h2>
              <div className="mt-4 space-y-2.5">
                {state.anniversaries.map((item) => {
                  const { nextDate, dDay } = getNextOccurrenceDDay(
                    item.date,
                    item.isRecurringYearly
                  );
                  const title = getAnniversaryTitle(item);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-cream-200 bg-cream-50/50 p-4"
                    >
                      <div>
                        <p className="text-sm font-bold text-warmgray-900">
                          {title}
                        </p>
                        <p className="text-xs text-warmgray-500">
                          {nextDate}
                          {item.isRecurringYearly &&
                            t(" (매년 반복)", " (every year)")}
                          {item.note && ` · ${item.note}`}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="pill-badge bg-rosewood-50 text-rosewood-600">
                          {dDay === 0
                            ? "D-DAY"
                            : dDay > 0
                            ? `D-${dDay}`
                            : `D+${Math.abs(dDay)}`}
                        </span>
                        <button
                          onClick={() =>
                            confirmDelete(title) && deleteAnniversary(item.id)
                          }
                          className="rounded-lg p-1.5 text-warmgray-400 hover:bg-rosewood-50 hover:text-rosewood-600"
                          title={t("삭제", "Delete")}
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
              {t("새 기념일 추가", "Add an anniversary")}
            </h2>
            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                {t("기념일 이름", "Name")}
              </label>
              <input
                type="text"
                required
                value={annivTitle}
                onChange={(e) => setAnnivTitle(e.target.value)}
                placeholder={t(
                  "예: 첫 해외여행 기념일",
                  "e.g. Our first trip abroad"
                )}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                {t("날짜", "Date")}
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
                {t("메모", "Note")}
              </label>
              <input
                type="text"
                value={annivNote}
                onChange={(e) => setAnnivNote(e.target.value)}
                placeholder={t(
                  "기억해 두고 싶은 짧은 메모",
                  "A short note"
                )}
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
              {t("매년 반복", "Repeat every year")}
            </label>
            <button type="submit" className="btn-primary w-full">
              <Plus className="h-4 w-4" />{" "}
              {t("기념일 등록", "Save anniversary")}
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
                  {t(
                    `${partnerUser.nickname}님과의 사적인 대화`,
                    `Private chat with ${partnerUser.nickname}`
                  )}
                </p>
                <p className="text-[11px] text-sage-600">
                  {state.sync && !isDisconnected
                    ? t(
                        "두 사람의 휴대폰에서 함께 봐요",
                        "Shared between your phones"
                      )
                    : t(
                        "이 기기에만 저장되는 대화예요",
                        "Saved on this device only"
                      )}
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
                <EmptyHint>
                  {t("첫 메시지를 보내 보세요.", "Send your first message.")}
                </EmptyHint>
              )}
              {state.messages.length > messagesShown && (
                // 브라우저가 이 버튼을 기준으로 화면을 붙들면 읽던 곳이 밀려난다.
                <button
                  type="button"
                  onClick={() => setMessagesShown((n) => n + MESSAGES_PER_PAGE)}
                  className="mx-auto block px-3 py-1.5 text-xs font-semibold text-rosewood-600 [overflow-anchor:none] hover:underline"
                >
                  {t("이전 대화 보기", "Show earlier messages")}
                </button>
              )}
              {state.messages.slice(-messagesShown).map((msg) => {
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
                    {isMine && isUnsent(state, "messages", msg.id) && (
                      <Clock
                        aria-label={t("보내는 중", "Sending")}
                        className="mb-1 h-3.5 w-3.5 shrink-0 text-warmgray-400"
                      />
                    )}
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
                        <Photo
                          src={msg.attachmentUrl}
                          alt={t("첨부 이미지", "Attached photo")}
                          className="mb-2 max-h-56 rounded-xl object-cover"
                          waitingClassName="h-40 w-40"
                        />
                      )}
                      <p>
                        {msg.type === "image"
                          ? t("사진을 공유했어요", "Shared a photo")
                          : msg.content}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {chatError && (
            <p
              role="alert"
              className="bg-rosewood-50 px-4 py-2 text-xs text-rosewood-700"
            >
              {t(
                "이 사진은 열 수 없는 형식이에요. JPG나 PNG 사진을 골라 주세요.",
                "This photo can't be opened. Please choose a JPG or PNG."
              )}
            </p>
          )}

          {/* Sticker Tray */}
          {showStickers && (
            <div className="border-t border-cream-200 bg-cream-50 px-4 py-2.5 flex flex-wrap gap-2">
              {getStickers().map((s) => (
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
              aria-label={t("사진 첨부", "Attach a photo")}
            >
              <ImagePlus className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowStickers((v) => !v)}
              className="rounded-xl p-2.5 text-warmgray-500 hover:bg-cream-100"
              aria-label={t("이모티콘 스티커", "Stickers")}
            >
              <Smile className="h-5 w-5" />
            </button>
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder={t("메시지", "Message")}
              className="input-field"
            />
            <button
              type="submit"
              aria-label={t("보내기", "Send")}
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
