"use client";

import React, { useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ko } from "date-fns/locale";
import {
  Bell,
  Calendar as CalendarIcon,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  Repeat,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { confirmDelete, saveFile } from "@/lib/browser";
import { useAppStore } from "@/lib/store";
import { cn, eventOccursOn, generateICS, getTodayStr } from "@/lib/utils";
import type {
  CalendarEvent,
  EventCategory,
  EventScope,
  RecurrenceRule,
  Visibility,
} from "@/types/domain";

const CATEGORY_META: Record<
  EventCategory,
  { label: string; dot: string; badge: string }
> = {
  date: {
    label: "데이트",
    dot: "bg-rosewood-500",
    badge: "bg-rosewood-50 text-rosewood-700 border-rosewood-200",
  },
  travel: {
    label: "여행",
    dot: "bg-sky-500",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
  },
  family: {
    label: "가족 행사",
    dot: "bg-amber-500",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
  },
  anniversary: {
    label: "기념일",
    dot: "bg-pink-500",
    badge: "bg-pink-50 text-pink-700 border-pink-200",
  },
  personal: {
    label: "개인 일정",
    dot: "bg-sage-500",
    badge: "bg-sage-50 text-sage-600 border-sage-200",
  },
};

const RECURRENCE_LABELS: Record<RecurrenceRule, string> = {
  none: "반복 없음",
  daily: "매일",
  weekly: "매주",
  monthly: "매월",
  yearly: "매년",
};

export default function CalendarPage() {
  const {
    state,
    currentUser,
    addEvent,
    deleteEvent,
    toggleEventChecklist,
    addEventChecklistItem,
  } = useAppStore();

  const todayStr = getTodayStr();
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [scopeFilter, setScopeFilter] = useState<"all" | EventScope>("all");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newCheckText, setNewCheckText] = useState("");
  const [showSyncNotice, setShowSyncNotice] = useState(false);

  // New event form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<EventCategory>("date");
  const [scope, setScope] = useState<EventScope>("shared");
  const [visibility, setVisibility] = useState<Visibility>(
    currentUser.defaultVisibility
  );
  const [startDate, setStartDate] = useState(todayStr);
  const [startTime, setStartTime] = useState("19:00");
  const [endDate, setEndDate] = useState(todayStr);
  const [endTime, setEndTime] = useState("21:00");
  const [allDay, setAllDay] = useState(false);
  const [location, setLocation] = useState("");
  const [recurrence, setRecurrence] = useState<RecurrenceRule>("none");
  const [reminderMinutes, setReminderMinutes] = useState(30);

  const visibleEvents = useMemo(() => {
    return state.events.filter((e) => {
      if (e.visibility === "private" && e.ownerId !== currentUser.id) return false;
      if (scopeFilter !== "all" && e.scope !== scopeFilter) return false;
      return true;
    });
  }, [state.events, currentUser.id, scopeFilter]);

  const calendarDays = useMemo(() => {
    if (viewMode === "month") {
      const start = startOfWeek(startOfMonth(cursorDate), { weekStartsOn: 0 });
      const end = endOfWeek(endOfMonth(cursorDate), { weekStartsOn: 0 });
      return eachDayOfInterval({ start, end });
    }
    const start = startOfWeek(cursorDate, { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end: addDays(start, 6) });
  }, [cursorDate, viewMode]);

  const eventsOnDay = (dayStr: string) =>
    visibleEvents.filter((e) => eventOccursOn(e, dayStr));

  const selectedDayEvents = useMemo(
    () => eventsOnDay(selectedDate),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedDate, visibleEvents]
  );

  const selectedEvent: CalendarEvent | undefined = useMemo(
    () =>
      visibleEvents.find((e) => e.id === selectedEventId) ??
      selectedDayEvents[0],
    [visibleEvents, selectedEventId, selectedDayEvents]
  );

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const lastDate = endDate >= startDate ? endDate : startDate;
    const endsBeforeStart = lastDate === startDate && endTime < startTime;
    addEvent({
      title: title.trim(),
      description: description.trim(),
      category,
      scope,
      visibility: scope === "shared" ? "shared" : visibility,
      startDate,
      startTime,
      endDate: lastDate,
      endTime: endsBeforeStart ? startTime : endTime,
      allDay,
      location: location.trim(),
      recurrence,
      reminderMinutes,
      checklist: [],
    });
    setTitle("");
    setDescription("");
    setLocation("");
    setShowNewModal(false);
    setSelectedDate(startDate);
  };

  const handleExportICS = () =>
    saveFile("our-days-calendar.ics", "text/calendar", generateICS(visibleEvents));

  const handleDeleteEvent = (ev: CalendarEvent) => {
    const label =
      ev.recurrence === "none" ? ev.title : `${ev.title} (반복 일정 전체)`;
    if (confirmDelete(label)) deleteEvent(ev.id);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-rosewood-500">
            Shared Schedule · 공동 캘린더
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold text-warmgray-900">
            두 사람의 시간을 조율하는 스마트 캘린더
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowSyncNotice((v) => !v)}
            className="btn-secondary text-xs py-2"
          >
            <RefreshCw className="h-3.5 w-3.5 text-sage-600" />
            Google Calendar 동기화
          </button>
          <button
            onClick={handleExportICS}
            className="btn-secondary text-xs py-2"
          >
            <Download className="h-3.5 w-3.5" />
            .ics 내보내기
          </button>
          <button
            onClick={() => {
              setStartDate(selectedDate);
              setEndDate(selectedDate);
              setShowNewModal(true);
            }}
            className="btn-primary text-xs py-2"
          >
            <Plus className="h-4 w-4" />
            일정 추가
          </button>
        </div>
      </div>

      {showSyncNotice && (
        <div className="rounded-2xl border border-sage-200 bg-sage-50 px-4 py-3 text-xs font-medium text-sage-600">
          Google 캘린더 자동 동기화는 아직 준비 중이에요. 지금은 &lsquo;.ics
          내보내기&rsquo;로 저장한 파일을 휴대폰 캘린더나 Google 캘린더(PC 웹 → 설정 →
          가져오기)에서 불러올 수 있어요.
        </div>
      )}

      {/* Toolbar */}
      <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              setCursorDate((d) =>
                viewMode === "month" ? subMonths(d, 1) : addDays(d, -7)
              )
            }
            className="rounded-xl p-2 hover:bg-cream-100"
            aria-label="이전"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="text-base font-bold text-warmgray-900 min-w-[140px] text-center">
            {format(cursorDate, "yyyy년 M월", { locale: ko })}
          </h2>
          <button
            onClick={() =>
              setCursorDate((d) =>
                viewMode === "month" ? addMonths(d, 1) : addDays(d, 7)
              )
            }
            className="rounded-xl p-2 hover:bg-cream-100"
            aria-label="다음"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            onClick={() => {
              setCursorDate(new Date());
              setSelectedDate(todayStr);
            }}
            className="rounded-xl border border-cream-300 px-3 py-1 text-xs font-semibold text-warmgray-700 hover:bg-cream-100"
          >
            오늘
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-cream-100 p-1 text-xs font-semibold">
            {(["all", "shared", "personal"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setScopeFilter(s)}
                className={cn(
                  "rounded-lg px-3 py-1 transition",
                  scopeFilter === s
                    ? "bg-white text-warmgray-900 shadow-xs"
                    : "text-warmgray-500"
                )}
              >
                {s === "all" ? "전체" : s === "shared" ? "공동 일정" : "개인 일정"}
              </button>
            ))}
          </div>

          <div className="flex rounded-xl bg-cream-100 p-1 text-xs font-semibold">
            <button
              onClick={() => setViewMode("month")}
              className={cn(
                "rounded-lg px-3 py-1 transition",
                viewMode === "month"
                  ? "bg-rosewood-500 text-white"
                  : "text-warmgray-500"
              )}
            >
              월간
            </button>
            <button
              onClick={() => setViewMode("week")}
              className={cn(
                "rounded-lg px-3 py-1 transition",
                viewMode === "week"
                  ? "bg-rosewood-500 text-white"
                  : "text-warmgray-500"
              )}
            >
              주간
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Calendar Grid + Selected Day/Event Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Grid */}
        <section className="card-surface p-4 sm:p-5 lg:col-span-8">
          <div className="grid grid-cols-7 text-center text-xs font-semibold text-warmgray-400 pb-2">
            {["일", "월", "화", "수", "목", "금", "토"].map((d, i) => (
              <div
                key={d}
                className={cn(i === 0 && "text-rosewood-400", i === 6 && "text-sky-500")}
              >
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((day) => {
              const dayStr = format(day, "yyyy-MM-dd");
              const inMonth = isSameMonth(day, cursorDate);
              const isToday = dayStr === todayStr;
              const isSelected = dayStr === selectedDate;
              const dayEvs = eventsOnDay(dayStr);

              return (
                <button
                  key={dayStr}
                  onClick={() => {
                    setSelectedDate(dayStr);
                    setSelectedEventId(dayEvs[0]?.id ?? null);
                  }}
                  className={cn(
                    "flex flex-col items-start rounded-2xl border p-2 text-left transition",
                    viewMode === "month" ? "min-h-[82px]" : "min-h-[150px]",
                    isSelected
                      ? "border-rosewood-400 bg-rosewood-50/60 ring-2 ring-rosewood-100"
                      : "border-cream-200/70 bg-white hover:bg-cream-50",
                    !inMonth && viewMode === "month" && "opacity-45"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold",
                      isToday
                        ? "bg-rosewood-500 text-white"
                        : "text-warmgray-700"
                    )}
                  >
                    {format(day, "d")}
                  </span>

                  <div className="mt-1.5 w-full space-y-1 overflow-hidden">
                    {dayEvs.slice(0, viewMode === "month" ? 2 : 5).map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center gap-1 rounded-md bg-cream-100/90 px-1.5 py-0.5 text-[10px] font-medium text-warmgray-800 truncate"
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            CATEGORY_META[ev.category].dot
                          )}
                        />
                        <span className="truncate">{ev.title}</span>
                      </div>
                    ))}
                    {dayEvs.length > (viewMode === "month" ? 2 : 5) && (
                      <p className="text-[10px] font-semibold text-rosewood-500 px-1">
                        +{dayEvs.length - (viewMode === "month" ? 2 : 5)}개 더
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Detail Sidebar */}
        <section className="space-y-4 lg:col-span-4">
          <div className="card-surface p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-warmgray-900">
                {selectedDate} 일정 ({selectedDayEvents.length})
              </h3>
              <button
                onClick={() => {
                  setStartDate(selectedDate);
                  setEndDate(selectedDate);
                  setShowNewModal(true);
                }}
                className="text-xs font-semibold text-rosewood-600 hover:underline"
              >
                + 추가
              </button>
            </div>

            <div className="mt-3 space-y-2">
              {selectedDayEvents.length === 0 ? (
                <p className="py-6 text-center text-xs text-warmgray-400">
                  이 날짜에 등록된 일정이 없습니다.
                </p>
              ) : (
                selectedDayEvents.map((ev) => (
                  <button
                    key={ev.id}
                    onClick={() => setSelectedEventId(ev.id)}
                    className={cn(
                      "w-full text-left rounded-2xl border p-3 transition",
                      selectedEvent?.id === ev.id
                        ? "border-rosewood-300 bg-rosewood-50/50"
                        : "border-cream-200 bg-cream-50/40 hover:bg-cream-50"
                    )}
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={cn(
                          "pill-badge border text-[10px] py-0.5",
                          CATEGORY_META[ev.category].badge
                        )}
                      >
                        {CATEGORY_META[ev.category].label}
                      </span>
                      <span className="text-[10px] font-semibold text-warmgray-500">
                        {ev.scope === "shared" ? "공동" : "개인"}
                      </span>
                      {ev.visibility === "private" && (
                        <Lock className="h-3 w-3 text-warmgray-400" />
                      )}
                      {ev.source === "google" && (
                        <span className="text-[10px] text-sky-600 font-semibold">
                          Google
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-bold text-warmgray-900">
                      {ev.title}
                    </p>
                    <p className="text-xs text-warmgray-500">
                      {ev.allDay ? "종일" : `${ev.startTime} - ${ev.endTime}`}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Selected Event Detail & Checklist */}
          {selectedEvent && (
            <div className="card-surface p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={cn(
                      "pill-badge border",
                      CATEGORY_META[selectedEvent.category].badge
                    )}
                  >
                    {CATEGORY_META[selectedEvent.category].label}
                  </span>
                  <h3 className="mt-2 text-base font-bold text-warmgray-900">
                    {selectedEvent.title}
                  </h3>
                </div>
                <button
                  onClick={() => handleDeleteEvent(selectedEvent)}
                  className="rounded-lg p-1.5 text-warmgray-400 hover:bg-rosewood-50 hover:text-rosewood-600"
                  title="일정 삭제"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {selectedEvent.description && (
                <p className="text-xs leading-relaxed text-warmgray-600">
                  {selectedEvent.description}
                </p>
              )}

              <div className="space-y-1.5 text-xs text-warmgray-600">
                <p className="flex items-center gap-2">
                  <CalendarIcon className="h-3.5 w-3.5 text-rosewood-500" />
                  {selectedEvent.startDate}
                  {selectedEvent.endDate !== selectedEvent.startDate &&
                    ` ~ ${selectedEvent.endDate}`}
                  {!selectedEvent.allDay &&
                    ` · ${selectedEvent.startTime} ~ ${selectedEvent.endTime}`}
                </p>
                {selectedEvent.location && (
                  <p className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-rosewood-500" />
                    {selectedEvent.location}
                  </p>
                )}
                <p className="flex items-center gap-2">
                  <Repeat className="h-3.5 w-3.5 text-rosewood-500" />
                  {RECURRENCE_LABELS[selectedEvent.recurrence]}
                </p>
                <p className="flex items-center gap-2">
                  <Bell className="h-3.5 w-3.5 text-rosewood-500" />
                  사전 알림: {selectedEvent.reminderMinutes}분 전
                </p>
              </div>

              {/* Event Checklist */}
              <div className="border-t border-cream-200 pt-3">
                <p className="text-xs font-bold text-warmgray-800 mb-2">
                  일정 체크리스트
                </p>
                <div className="space-y-1.5">
                  {selectedEvent.checklist.map((item) => (
                    <button
                      key={item.id}
                      onClick={() =>
                        toggleEventChecklist(selectedEvent.id, item.id)
                      }
                      className="w-full flex items-center gap-2 rounded-xl px-2 py-1.5 text-left text-xs hover:bg-cream-50"
                    >
                      {item.done ? (
                        <CheckSquare className="h-4 w-4 text-rosewood-500 shrink-0" />
                      ) : (
                        <Square className="h-4 w-4 text-warmgray-400 shrink-0" />
                      )}
                      <span
                        className={cn(
                          item.done && "line-through text-warmgray-400"
                        )}
                      >
                        {item.text}
                      </span>
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addEventChecklistItem(selectedEvent.id, newCheckText);
                    setNewCheckText("");
                  }}
                  className="mt-2 flex gap-1.5"
                >
                  <input
                    type="text"
                    value={newCheckText}
                    onChange={(e) => setNewCheckText(e.target.value)}
                    placeholder="준비물이나 할 일 추가..."
                    className="input-field py-1.5 text-xs"
                  />
                  <button type="submit" className="btn-secondary py-1.5 px-3 text-xs">
                    추가
                  </button>
                </form>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Add Event Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-warmgray-900/35 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateEvent}
            className="w-full max-w-lg rounded-3xl border border-cream-200 bg-white p-6 shadow-float space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-warmgray-900">
                새 일정 등록
              </h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-xl p-1.5 text-warmgray-400 hover:bg-cream-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                일정 제목
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 한남동 전시회 데이트"
                className="input-field mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  구분
                </label>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as EventScope)}
                  className="input-field mt-1"
                >
                  <option value="shared">공동 일정</option>
                  <option value="personal">개인 일정</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  유형
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as EventCategory)}
                  className="input-field mt-1"
                >
                  <option value="date">데이트</option>
                  <option value="travel">여행</option>
                  <option value="family">가족 행사</option>
                  <option value="anniversary">기념일</option>
                  <option value="personal">개인</option>
                </select>
              </div>
            </div>

            {scope === "personal" && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-warmgray-600">공개 범위:</span>
                <button
                  type="button"
                  onClick={() => setVisibility("shared")}
                  className={cn(
                    "rounded-xl px-3 py-1 font-semibold",
                    visibility === "shared"
                      ? "bg-sage-100 text-sage-600"
                      : "bg-cream-100 text-warmgray-500"
                  )}
                >
                  파트너에게도 표시
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility("private")}
                  className={cn(
                    "rounded-xl px-3 py-1 font-semibold",
                    visibility === "private"
                      ? "bg-warmgray-800 text-white"
                      : "bg-cream-100 text-warmgray-500"
                  )}
                >
                  나만 보기
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  시작일
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (endDate < e.target.value) setEndDate(e.target.value);
                  }}
                  className="input-field mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  종료일
                </label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="input-field mt-1"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-warmgray-700">
              <input
                type="checkbox"
                checked={allDay}
                onChange={(e) => setAllDay(e.target.checked)}
              />
              종일 일정
            </label>

            {!allDay && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-warmgray-600">
                    시작 시간
                  </label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="input-field mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-warmgray-600">
                    종료 시간
                  </label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="input-field mt-1"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  반복 규칙
                </label>
                <select
                  value={recurrence}
                  onChange={(e) =>
                    setRecurrence(e.target.value as RecurrenceRule)
                  }
                  className="input-field mt-1"
                >
                  <option value="none">반복 없음</option>
                  <option value="daily">매일</option>
                  <option value="weekly">매주</option>
                  <option value="monthly">매월</option>
                  <option value="yearly">매년</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  사전 알림
                </label>
                <select
                  value={reminderMinutes}
                  onChange={(e) => setReminderMinutes(Number(e.target.value))}
                  className="input-field mt-1"
                >
                  <option value={10}>10분 전</option>
                  <option value={30}>30분 전</option>
                  <option value={60}>1시간 전</option>
                  <option value={1440}>하루 전</option>
                </select>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-warmgray-500">
              알림은 이 앱에서 직접 울리지 않아요. .ics로 내보내 휴대폰 캘린더에
              넣으면 그 캘린더가 알려 줘요.
            </p>

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                장소
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="예: 서울 성동구 서울숲길"
                className="input-field mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                메모
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="예약 정보나 준비 메모"
                className="input-field mt-1 resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="btn-secondary"
              >
                취소
              </button>
              <button type="submit" className="btn-primary">
                일정 저장
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
