"use client";

import React, { Suspense, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Clock,
  Download,
  Film,
  ImagePlus,
  Images,
  Lock,
  MapPin,
  Plane,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { EmptyHint } from "@/components/ui/EmptyHint";
import { PhotoStrip } from "@/components/ui/PhotoStrip";
import { confirmDelete, saveFile } from "@/lib/browser";
import { readPhotos } from "@/lib/photo";
import { useAppStore } from "@/lib/store";
import { useTab } from "@/lib/use-tab";
import { MOOD_META, cn, formatKRW, getTodayStr } from "@/lib/utils";
import type { CultureKind, MoodType, Visibility } from "@/types/domain";

const ARCHIVE_TABS = ["timeline", "timetravel", "culture", "trips"] as const;
type ArchiveTab = (typeof ARCHIVE_TABS)[number];

export default function MemoriesPage() {
  return (
    <Suspense>
      <MemoriesContent />
    </Suspense>
  );
}

function MemoriesContent() {
  const {
    state,
    currentUser,
    addMemory,
    deleteMemory,
    addCultureLog,
    deleteCultureLog,
  } = useAppStore();

  const today = getTodayStr();
  const [tab, setTab] = useTab(ARCHIVE_TABS);
  const [query, setQuery] = useState("");
  const [emotionFilter, setEmotionFilter] = useState<"all" | MoodType>("all");
  const [showAddMemory, setShowAddMemory] = useState(false);

  // Add memory form
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [date, setDate] = useState(today);
  const [emotion, setEmotion] = useState<MoodType>("happy");
  const [locationName, setLocationName] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [visibility, setVisibility] = useState<Visibility>(
    currentUser.defaultVisibility
  );
  const [photos, setPhotos] = useState<string[]>([]);
  const [readingPhotos, setReadingPhotos] = useState(false);
  const [failedPhotos, setFailedPhotos] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Culture / Trip form
  const [cultureKind, setCultureKind] = useState<CultureKind>("movie");
  const [cultureTitle, setCultureTitle] = useState("");
  const [cultureCreator, setCultureCreator] = useState("");
  const [cultureDate, setCultureDate] = useState(today);
  const [cultureRating, setCultureRating] = useState(5);
  const [cultureReview, setCultureReview] = useState("");
  const [tripBudget, setTripBudget] = useState("");

  const visibleMemories = useMemo(() => {
    return state.memories
      .filter(
        (m) => m.visibility === "shared" || m.authorId === currentUser.id
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.memories, currentUser.id]);

  const filteredMemories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visibleMemories.filter((m) => {
      if (emotionFilter !== "all" && m.emotion !== emotionFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q) ||
        m.locationName.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [visibleMemories, query, emotionFilter]);

  // Monthly grouping for "월별 요약 & 우리의 1년"
  const monthlySummary = useMemo(() => {
    const map = new Map<string, typeof visibleMemories>();
    for (const mem of visibleMemories) {
      const ym = mem.date.slice(0, 7);
      const list = map.get(ym) ?? [];
      list.push(mem);
      map.set(ym, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [visibleMemories]);

  const lastYearTodayMemories = useMemo(() => {
    const mmdd = today.slice(5);
    return visibleMemories.filter(
      (m) => m.date.slice(5) === mmdd && m.date.slice(0, 4) !== today.slice(0, 4)
    );
  }, [visibleMemories, today]);

  const handlePhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    setReadingPhotos(true);
    const result = await readPhotos(files);
    setPhotos((prev) => [...prev, ...result.photos]);
    setFailedPhotos(result.failed);
    setReadingPhotos(false);
  };

  const handleSaveMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addMemory({
      title: title.trim(),
      content: content.trim(),
      date,
      emotion,
      locationName: locationName.trim() || "우리의 공간",
      tags: tagsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      visibility,
      photos,
    });
    setTitle("");
    setContent("");
    setLocationName("");
    setTagsInput("");
    setPhotos([]);
    setFailedPhotos(0);
    setShowAddMemory(false);
  };

  const handleExportYearBook = () => {
    const payload = {
      album: `${state.couple.coupleName} — 우리의 1년 요약`,
      exportedAt: new Date().toISOString(),
      totalMemories: visibleMemories.length,
      memories: visibleMemories,
      cultureLogs: state.cultureLogs,
    };
    void saveFile(
      "our-days-yearbook.json",
      "application/json",
      JSON.stringify(payload, null, 2)
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-rosewood-500">
            Our Archive · 추억 앨범
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold text-warmgray-900">
            날짜·장소·감정으로 다시 꺼내 보는 우리의 아카이브
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportYearBook}
            className="btn-secondary text-xs py-2"
          >
            <Download className="h-3.5 w-3.5" />
            앨범 내보내기
          </button>
          <button
            onClick={() => setShowAddMemory(true)}
            className="btn-primary text-xs py-2"
          >
            <Plus className="h-4 w-4" />
            새 추억 기록
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "timeline", label: "사진 타임라인", icon: Images },
          { id: "timetravel", label: "시간 여행 · 월별 요약", icon: Clock },
          { id: "culture", label: "영화 · 책 아카이브", icon: Film },
          { id: "trips", label: "여행 기록 DB", icon: Plane },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as ArchiveTab)}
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

      {/* TAB 1: Timeline */}
      {tab === "timeline" && (
        <div className="space-y-4">
          <div className="card-surface p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-warmgray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="추억 제목, 장소, 태그로 검색..."
                className="input-field pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setEmotionFilter("all")}
                className={cn(
                  "rounded-xl px-3 py-1.5 text-xs font-semibold",
                  emotionFilter === "all"
                    ? "bg-rosewood-500 text-white"
                    : "bg-cream-100 text-warmgray-600"
                )}
              >
                전체 감정
              </button>
              {(Object.keys(MOOD_META) as MoodType[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setEmotionFilter(m)}
                  className={cn(
                    "rounded-xl px-2.5 py-1.5 text-xs font-semibold",
                    emotionFilter === m
                      ? "bg-rosewood-100 text-rosewood-700"
                      : "bg-cream-100 text-warmgray-600"
                  )}
                >
                  {MOOD_META[m].emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMemories.length === 0 && (
              <EmptyHint>
                {visibleMemories.length === 0
                  ? "아직 기록한 추억이 없어요. 첫 추억을 남겨 보세요."
                  : "조건에 맞는 추억이 없어요."}
              </EmptyHint>
            )}
            {filteredMemories.map((mem) => {
              const author =
                state.users.find((u) => u.id === mem.authorId) ?? currentUser;
              return (
                <article
                  key={mem.id}
                  className="card-surface overflow-hidden flex flex-col"
                >
                  {mem.photos.length > 0 ? (
                    <PhotoStrip photos={mem.photos} alt={mem.title} />
                  ) : (
                    <div className="aspect-[16/10] bg-gradient-to-br from-rosewood-50 to-cream-100 flex items-center justify-center text-4xl">
                      {MOOD_META[mem.emotion].emoji}
                    </div>
                  )}

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs text-warmgray-500">
                        <span>{mem.date}</span>
                        <div className="flex items-center gap-1.5">
                          <span>
                            {MOOD_META[mem.emotion].emoji}{" "}
                            {MOOD_META[mem.emotion].label}
                          </span>
                          {mem.visibility === "private" && (
                            <Lock className="h-3 w-3 text-warmgray-400" />
                          )}
                        </div>
                      </div>
                      <h3 className="mt-2 text-base font-bold text-warmgray-900">
                        {mem.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-warmgray-600">
                        {mem.content}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-cream-200/80 space-y-2">
                      <div className="flex items-center justify-between text-xs text-warmgray-500">
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="h-3.5 w-3.5 text-rosewood-500 shrink-0" />
                          {mem.locationName}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span>
                            {author.avatarEmoji} {author.nickname}
                          </span>
                          <button
                            onClick={() =>
                              confirmDelete(mem.title) && deleteMemory(mem.id)
                            }
                            className="p-1.5 text-warmgray-400 hover:text-rosewood-600"
                            aria-label={`${mem.title} 삭제`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      {mem.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {mem.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-cream-100 px-2.5 py-0.5 text-[11px] font-medium text-warmgray-600"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Time Travel & Monthly / Yearly Summary */}
      {tab === "timetravel" && (
        <div className="space-y-6">
          {/* Last Year Today */}
          <section className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50/70 via-white to-rosewood-50/60 p-6 shadow-soft">
            <div className="flex items-center gap-2 text-amber-700 font-bold text-sm">
              <Sparkles className="h-4 w-4" />
              작년 오늘의 추억 ({today.slice(5)})
            </div>
            {lastYearTodayMemories.length === 0 ? (
              <p className="mt-3 text-sm text-warmgray-500">
                작년 오늘 날짜에 기록된 추억이 아직 없어요. 오늘의 순간을 남기면
                내년 오늘 다시 찾아옵니다!
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                {lastYearTodayMemories.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-col sm:flex-row gap-4 rounded-2xl bg-white p-4 border border-amber-100"
                  >
                    {m.photos[0] && (
                      <img
                        src={m.photos[0]}
                        alt={m.title}
                        className="h-28 w-full sm:w-36 rounded-xl object-cover"
                      />
                    )}
                    <div>
                      <p className="text-xs font-semibold text-rosewood-500">
                        {m.date} · {m.locationName}
                      </p>
                      <h3 className="mt-1 text-base font-bold text-warmgray-900">
                        {m.title}
                      </h3>
                      <p className="mt-1 text-xs text-warmgray-600">
                        {m.content}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Monthly Summaries */}
          <section className="card-surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-warmgray-900">
                  월별 추억 자동 요약 & 우리의 1년
                </h2>
                <p className="text-xs text-warmgray-500">
                  총 {visibleMemories.length}개의 추억이 월별로 정리되어
                  있습니다.
                </p>
              </div>
              <button
                onClick={handleExportYearBook}
                className="btn-secondary text-xs py-2"
              >
                <Download className="h-3.5 w-3.5" /> 연간 앨범 JSON 저장
              </button>
            </div>

            <div className="space-y-4">
              {monthlySummary.map(([ym, list]) => (
                <div
                  key={ym}
                  className="rounded-2xl border border-cream-200 bg-cream-50/50 p-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-base font-bold text-warmgray-900">
                      {ym.replace("-", "년 ")}월
                    </h3>
                    <span className="pill-badge bg-rosewood-50 text-rosewood-600">
                      추억 {list.length}편
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {list.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-xl bg-white p-3 border border-cream-200/80"
                      >
                        <p className="text-xs font-semibold text-warmgray-400">
                          {m.date} · {MOOD_META[m.emotion].emoji}
                        </p>
                        <p className="mt-1 text-sm font-bold text-warmgray-900">
                          {m.title}
                        </p>
                        <p className="mt-0.5 text-xs text-warmgray-500 truncate">
                          📍 {m.locationName}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3 & 4: Culture Logs (Movies/Books) & Trips */}
      {(tab === "culture" || tab === "trips") && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-3">
            {!state.cultureLogs.some((c) => (c.kind === "trip") === (tab === "trips")) && (
              <EmptyHint>아직 기록이 없어요.</EmptyHint>
            )}
            {state.cultureLogs
              .filter((c) =>
                tab === "trips" ? c.kind === "trip" : c.kind !== "trip"
              )
              .map((item) => (
                <div key={item.id} className="card-surface p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="pill-badge bg-rosewood-50 text-rosewood-600">
                        {item.kind === "movie" ? (
                          <>
                            <Film className="h-3 w-3" /> 영화
                          </>
                        ) : item.kind === "book" ? (
                          <>
                            <BookOpen className="h-3 w-3" /> 책
                          </>
                        ) : (
                          <>
                            <Plane className="h-3 w-3" /> 여행
                          </>
                        )}
                      </span>
                      <span className="text-xs text-warmgray-400">
                        {item.date}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-0.5 text-amber-500 text-xs font-bold">
                        {Array.from({ length: item.rating }).map((_, i) => (
                          <Star
                            key={i}
                            className="h-3.5 w-3.5 fill-amber-400"
                          />
                        ))}
                      </span>
                      <button
                        onClick={() =>
                          confirmDelete(item.title) && deleteCultureLog(item.id)
                        }
                        aria-label={`${item.title} 삭제`}
                        className="p-1.5 text-warmgray-400 hover:text-rosewood-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-warmgray-900">
                    {item.title}
                  </h3>
                  <p className="text-xs text-warmgray-500">
                    {item.kind === "trip" ? "방문 코스: " : "감독/저자: "}
                    {item.creator}
                    {item.budget ? ` · 총 경비 ${formatKRW(item.budget)}` : ""}
                  </p>
                  <p className="mt-2.5 text-sm text-warmgray-700 leading-relaxed">
                    {item.review}
                  </p>
                </div>
              ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!cultureTitle.trim()) return;
              addCultureLog({
                kind: tab === "trips" ? "trip" : cultureKind,
                title: cultureTitle.trim(),
                creator: cultureCreator.trim(),
                date: cultureDate,
                rating: cultureRating,
                review: cultureReview.trim(),
                budget:
                  tab === "trips" && tripBudget ? Number(tripBudget) : undefined,
              });
              setCultureTitle("");
              setCultureCreator("");
              setCultureReview("");
              setTripBudget("");
            }}
            className="card-surface p-6 lg:col-span-5 space-y-4 h-fit"
          >
            <h2 className="text-base font-bold text-warmgray-900">
              {tab === "trips" ? "새 여행 아카이브 추가" : "영화 · 책 감상 기록"}
            </h2>
            {tab !== "trips" && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCultureKind("movie")}
                  className={cn(
                    "flex-1 rounded-xl py-2 text-xs font-semibold",
                    cultureKind === "movie"
                      ? "bg-rosewood-500 text-white"
                      : "bg-cream-100 text-warmgray-600"
                  )}
                >
                  🎬 함께 본 영화
                </button>
                <button
                  type="button"
                  onClick={() => setCultureKind("book")}
                  className={cn(
                    "flex-1 rounded-xl py-2 text-xs font-semibold",
                    cultureKind === "book"
                      ? "bg-rosewood-500 text-white"
                      : "bg-cream-100 text-warmgray-600"
                  )}
                >
                  📚 함께 읽은 책
                </button>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                제목
              </label>
              <input
                type="text"
                required
                value={cultureTitle}
                onChange={(e) => setCultureTitle(e.target.value)}
                placeholder={
                  tab === "trips"
                    ? "예: 부산 광안리 1박 2일"
                    : "예: 라라랜드 / 작은 아씨들"
                }
                className="input-field mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  {tab === "trips" ? "주요 방문지" : "감독 / 작가"}
                </label>
                <input
                  type="text"
                  value={cultureCreator}
                  onChange={(e) => setCultureCreator(e.target.value)}
                  placeholder={tab === "trips" ? "광안리 · 해운대" : "이름"}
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
                  value={cultureDate}
                  onChange={(e) => setCultureDate(e.target.value)}
                  className="input-field mt-1"
                />
              </div>
            </div>

            {tab === "trips" && (
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  총 여행 경비 (원)
                </label>
                <input
                  type="number"
                  value={tripBudget}
                  onChange={(e) => setTripBudget(e.target.value)}
                  placeholder="예: 450000"
                  className="input-field mt-1"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                우리의 평점 ({cultureRating}점)
              </label>
              <div className="mt-1 flex gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setCultureRating(star)}
                    className="p-1"
                  >
                    <Star
                      className={cn(
                        "h-6 w-6",
                        star <= cultureRating
                          ? "fill-amber-400 text-amber-400"
                          : "text-warmgray-300"
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                감상 및 기록
              </label>
              <textarea
                rows={3}
                value={cultureReview}
                onChange={(e) => setCultureReview(e.target.value)}
                placeholder="가장 기억에 남았던 장면이나 순간을 적어보세요..."
                className="input-field mt-1 resize-none"
              />
            </div>

            <button type="submit" className="btn-primary w-full">
              아카이브에 저장
            </button>
          </form>
        </div>
      )}

      {/* Add Memory Modal */}
      {showAddMemory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-warmgray-900/35 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveMemory}
            className="w-full max-w-lg rounded-3xl border border-cream-200 bg-white p-6 shadow-float space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-warmgray-900">
                새 추억 기록하기
              </h2>
              <button
                type="button"
                onClick={() => setShowAddMemory(false)}
                className="rounded-xl p-1.5 text-warmgray-400 hover:bg-cream-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                사진 첨부
              </label>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoFiles}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-1.5 w-full flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-cream-300 bg-cream-50/70 py-5 text-xs font-semibold text-warmgray-600 hover:border-rosewood-300 hover:bg-rosewood-50/30"
              >
                <ImagePlus className="h-5 w-5 text-rosewood-500" />
                {readingPhotos
                  ? "사진을 불러오는 중..."
                  : `사진 선택하기 (${photos.length}장 선택됨)`}
              </button>
              {failedPhotos > 0 && (
                <p role="alert" className="mt-2 text-xs text-rosewood-700">
                  사진 {failedPhotos}장은 열 수 없는 형식이라 넣지 못했어요. JPG나
                  PNG 사진을 골라 주세요.
                </p>
              )}
              {photos.length > 0 && (
                <div className="mt-2 flex gap-2 overflow-x-auto">
                  {photos.map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt="업로드 미리보기"
                      className="h-16 w-24 rounded-xl object-cover shrink-0 border border-cream-200"
                    />
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                추억 제목
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 벚꽃길 걸으며 마신 딸기 라떼"
                className="input-field mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  날짜
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="input-field mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  장소
                </label>
                <input
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="예: 석촌호수"
                  className="input-field mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  당시의 감정
                </label>
                <select
                  value={emotion}
                  onChange={(e) => setEmotion(e.target.value as MoodType)}
                  className="input-field mt-1"
                >
                  {(Object.keys(MOOD_META) as MoodType[]).map((m) => (
                    <option key={m} value={m}>
                      {MOOD_META[m].emoji} {MOOD_META[m].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  공개 범위
                </label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as Visibility)}
                  className="input-field mt-1"
                >
                  <option value="shared">커플 공동 공개</option>
                  <option value="private">나만 보기</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                태그 (쉼표로 구분)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="데이트, 카페, 노을"
                className="input-field mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                이야기
              </label>
              <textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="이날의 분위기, 대화, 기억하고 싶은 마음을 남겨보세요..."
                className="input-field mt-1 resize-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddMemory(false)}
                className="btn-secondary"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={readingPhotos}
                className="btn-primary"
              >
                추억 저장
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
