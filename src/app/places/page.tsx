"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Coffee,
  Compass,
  MapPin,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Utensils,
} from "lucide-react";
import { confirmDelete } from "@/lib/browser";
import { t } from "@/lib/language";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { PlaceCategory, PlaceStatus } from "@/types/domain";

const CATEGORY_INFO: Record<
  PlaceCategory,
  { label: () => string; icon: React.ComponentType<{ className?: string }> }
> = {
  restaurant: { label: () => t("맛집", "Restaurant"), icon: Utensils },
  cafe: { label: () => t("카페", "Cafe"), icon: Coffee },
  travel: { label: () => t("여행지", "Travel"), icon: Compass },
  activity: { label: () => t("데이트 활동", "Activity"), icon: Sparkles },
  etc: { label: () => t("기타", "Other"), icon: MapPin },
};

const REGION_PRESETS = [
  { label: () => t("서울 성수", "Seongsu"), lat: 37.5445, lng: 127.0557 },
  {
    label: () => t("서울 해방촌", "Haebangchon"),
    lat: 37.5432,
    lng: 126.9854,
  },
  { label: () => t("강원 강릉", "Gangneung"), lat: 37.7519, lng: 128.8761 },
  { label: () => t("제주 애월", "Aewol, Jeju"), lat: 33.4622, lng: 126.3111 },
  { label: () => t("부산 광안리", "Gwangalli"), lat: 35.1532, lng: 129.1189 },
];

export default function PlacesPage() {
  const {
    state,
    currentUser,
    addPlace,
    approvePlace,
    markPlaceVisited,
    deletePlace,
  } = useAppStore();

  const [statusFilter, setStatusFilter] = useState<"all" | PlaceStatus>("all");
  const [catFilter, setCatFilter] = useState<"all" | PlaceCategory>("all");
  const [selectedId, setSelectedId] = useState<string>(
    state.places[0]?.id ?? ""
  );

  // Add place form
  const [name, setName] = useState("");
  const [category, setCategory] = useState<PlaceCategory>("cafe");
  const [address, setAddress] = useState("");
  const [memo, setMemo] = useState("");
  const [lat, setLat] = useState(37.5445);
  const [lng, setLng] = useState(127.0557);

  // Visit review inline state
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");

  const filteredPlaces = useMemo(() => {
    return state.places.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (catFilter !== "all" && p.category !== catFilter) return false;
      return true;
    });
  }, [state.places, statusFilter, catFilter]);

  const activePlace =
    filteredPlaces.find((p) => p.id === selectedId) ?? filteredPlaces[0];

  const osmUrl = activePlace
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${
        activePlace.lng - 0.015
      }%2C${activePlace.lat - 0.01}%2C${activePlace.lng + 0.015}%2C${
        activePlace.lat + 0.01
      }&layer=mapnik&marker=${activePlace.lat}%2C${activePlace.lng}`
    : null;

  const handleAddPlace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addPlace({
      name: name.trim(),
      category,
      address: address.trim() || t("주소 미입력", "No address"),
      lat,
      lng,
      memo: memo.trim(),
    });
    setName("");
    setAddress("");
    setMemo("");
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-rosewood-500">
          {t("Date Curation · 함께 가고 싶은 곳", "Date Curation")}
        </p>
        <h1 className="mt-1 font-serif text-2xl font-bold text-warmgray-900">
          {t(
            "서로 제안하고 함께 채워 가는 우리만의 데이트 지도",
            "Suggest places and fill your own date map together"
          )}
        </h1>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: t("전체", "All") },
            { id: "proposed", label: t("제안 확인 대기", "To review") },
            { id: "wishlist", label: t("가고 싶은 곳", "Wishlist") },
            { id: "visited", label: t("방문 완료", "Visited") },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setStatusFilter(s.id as "all" | PlaceStatus)}
              className={cn(
                "rounded-2xl px-3.5 py-2 text-xs font-semibold transition",
                statusFilter === s.id
                  ? "bg-rosewood-500 text-white shadow-xs"
                  : "bg-white border border-cream-200 text-warmgray-600 hover:bg-cream-50"
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setCatFilter("all")}
            className={cn(
              "rounded-xl px-3 py-1.5 text-xs font-semibold",
              catFilter === "all"
                ? "bg-warmgray-800 text-white"
                : "bg-cream-100 text-warmgray-600"
            )}
          >
            {t("모든 유형", "All types")}
          </button>
          {(Object.keys(CATEGORY_INFO) as PlaceCategory[]).map((cat) => (
            <button
              key={cat}
              onClick={() => setCatFilter(cat)}
              className={cn(
                "rounded-xl px-3 py-1.5 text-xs font-semibold",
                catFilter === cat
                  ? "bg-rosewood-100 text-rosewood-700"
                  : "bg-cream-100 text-warmgray-600"
              )}
            >
              {CATEGORY_INFO[cat].label()}
            </button>
          ))}
        </div>
      </div>

      {/* Main Layout: Places List + Map & Add Place */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Places List */}
        <section className="lg:col-span-7 space-y-3">
          {filteredPlaces.length === 0 ? (
            <div className="card-surface p-10 text-center text-sm text-warmgray-400">
              {t(
                "조건에 맞는 장소가 없습니다. 새로운 장소를 제안해 보세요!",
                "No places match. Suggest a new one!"
              )}
            </div>
          ) : (
            filteredPlaces.map((place) => {
              const proposer =
                state.users.find((u) => u.id === place.proposedBy) ??
                currentUser;
              const CatIcon = CATEGORY_INFO[place.category].icon;
              const isSelected = activePlace?.id === place.id;
              const canApprove =
                place.status === "proposed" &&
                place.proposedBy !== currentUser.id;

              return (
                <div
                  key={place.id}
                  onClick={() => setSelectedId(place.id)}
                  className={cn(
                    "card-surface p-5 cursor-pointer transition",
                    isSelected && "ring-2 ring-rosewood-300 border-rosewood-300"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="pill-badge bg-cream-100 text-warmgray-700">
                        <CatIcon className="h-3.5 w-3.5 text-rosewood-500" />
                        {CATEGORY_INFO[place.category].label()}
                      </span>
                      <span
                        className={cn(
                          "pill-badge",
                          place.status === "proposed"
                            ? "bg-amber-50 text-amber-700"
                            : place.status === "wishlist"
                            ? "bg-rosewood-50 text-rosewood-600"
                            : "bg-sage-100 text-sage-600"
                        )}
                      >
                        {place.status === "proposed"
                          ? t("제안됨", "Suggested")
                          : place.status === "wishlist"
                          ? t("가고 싶은 곳", "Wishlist")
                          : t("방문 완료", "Visited")}
                      </span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirmDelete(place.name)) deletePlace(place.id);
                      }}
                      aria-label={t(
                        `${place.name} 삭제`,
                        `Delete ${place.name}`
                      )}
                      className="p-1.5 text-warmgray-400 hover:text-rosewood-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <h3 className="mt-2.5 text-base font-bold text-warmgray-900">
                    {place.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-warmgray-500">
                    📍 {place.address} · {t("제안", "Suggested by")}:{" "}
                    {proposer.avatarEmoji} {proposer.nickname}
                  </p>
                  {place.memo && (
                    <p className="mt-2 text-xs text-warmgray-700 bg-cream-50 rounded-xl p-2.5">
                      “{place.memo}”
                    </p>
                  )}

                  {place.status === "visited" && place.review && (
                    <div className="mt-3 rounded-xl border border-sage-200 bg-sage-50/60 p-3">
                      <div className="flex items-center gap-1 text-amber-500">
                        {Array.from({ length: place.rating ?? 5 }).map((_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-amber-400" />
                        ))}
                        <span className="ml-1 text-[11px] text-warmgray-500">
                          {t(
                            `${place.visitedAt} 방문 후기`,
                            `Visited on ${place.visitedAt}`
                          )}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-warmgray-800">
                        {place.review}
                      </p>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {canApprove && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          approvePlace(place.id);
                        }}
                        className="btn-primary text-xs py-1.5 px-3"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {t(
                          "좋아요! 가고 싶은 곳에 추가",
                          "Love it! Add to wishlist"
                        )}
                      </button>
                    )}
                    {place.status === "proposed" && !canApprove && (
                      <span className="text-[11px] text-amber-700">
                        {state.sync
                          ? t("상대방 확인 대기 중", "Waiting for your partner")
                          : t(
                              "상대방 확인 대기 중 (시점 전환 버튼으로 승인할 수 있어요)",
                              "Waiting for your partner (switch person to approve it)"
                            )}
                      </span>
                    )}
                    {place.status === "wishlist" && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setReviewingId(
                            reviewingId === place.id ? null : place.id
                          );
                        }}
                        className="btn-secondary text-xs py-1.5 px-3"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-sage-600" />
                        {t("방문 완료 & 후기 작성", "We went! Write a review")}
                      </button>
                    )}
                  </div>

                  {reviewingId === place.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 rounded-2xl border border-cream-200 bg-white p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setReviewRating(s)}
                          >
                            <Star
                              className={cn(
                                "h-5 w-5",
                                s <= reviewRating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-warmgray-300"
                              )}
                            />
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={reviewText}
                        onChange={(e) => setReviewText(e.target.value)}
                        placeholder={t(
                          "솔직한 후기를 남겨 보세요",
                          "How was it, honestly?"
                        )}
                        className="input-field py-2 text-xs"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setReviewingId(null)}
                          className="btn-secondary py-1.5 text-xs"
                        >
                          {t("취소", "Cancel")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            markPlaceVisited(
                              place.id,
                              reviewRating,
                              reviewText ||
                                t(
                                  "함께 다녀와서 행복했던 곳!",
                                  "So happy we went there together!"
                                )
                            );
                            setReviewingId(null);
                            setReviewText("");
                          }}
                          className="btn-primary py-1.5 text-xs"
                        >
                          {t("후기 저장", "Save review")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>

        {/* Right: Map + Propose Place Form */}
        <section className="lg:col-span-5 space-y-5">
          {/* Interactive Map Card */}
          <div className="card-surface overflow-hidden">
            <div className="px-5 py-3.5 border-b border-cream-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-rosewood-500">
                  {t("지역 지도 미리보기", "Map preview")}
                </p>
                <p className="text-sm font-bold text-warmgray-900 truncate">
                  {activePlace?.name ??
                    t("장소를 선택해 주세요", "Choose a place")}
                </p>
              </div>
              {activePlace && (
                <a
                  href={`https://map.kakao.com/?q=${encodeURIComponent(activePlace.name)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-rosewood-600 hover:underline shrink-0"
                >
                  {t("카카오맵에서 찾기 ↗", "Find on KakaoMap ↗")}
                </a>
              )}
            </div>
            {osmUrl ? (
              <iframe
                title={t("선택된 장소 지도", "Map of the selected place")}
                src={osmUrl}
                className="h-64 w-full border-0"
                loading="lazy"
              />
            ) : (
              <div className="h-64 flex items-center justify-center text-xs text-warmgray-400">
                {t(
                  "지도에 표시할 장소가 없습니다.",
                  "No place to show on the map."
                )}
              </div>
            )}
          </div>

          {/* Propose New Place */}
          <form onSubmit={handleAddPlace} className="card-surface p-5 space-y-3.5">
            <h2 className="text-base font-bold text-warmgray-900">
              {t("새 데이트 장소 제안하기", "Suggest a new place")}
            </h2>
            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                {t("장소명", "Name")}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t(
                  "예: 연남동 햇살 브런치 카페",
                  "e.g. Brunch cafe in Yeonnam"
                )}
                className="input-field mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  {t("카테고리", "Type")}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PlaceCategory)}
                  className="input-field mt-1"
                >
                  <option value="restaurant">{t("맛집", "Restaurant")}</option>
                  <option value="cafe">{t("카페", "Cafe")}</option>
                  <option value="travel">{t("여행지", "Travel")}</option>
                  <option value="activity">
                    {t("데이트 활동", "Activity")}
                  </option>
                  <option value="etc">{t("기타", "Other")}</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  {t("지도에 표시할 지역", "Area on the map")}
                </label>
                <select
                  onChange={(e) => {
                    const preset = REGION_PRESETS[Number(e.target.value)];
                    if (preset) {
                      setLat(preset.lat);
                      setLng(preset.lng);
                    }
                  }}
                  className="input-field mt-1"
                >
                  {REGION_PRESETS.map((r, i) => (
                    <option key={r.label()} value={i}>
                      {r.label()}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                {t("주소", "Address")}
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t(
                  "예: 서울 마포구 동교로 242",
                  "e.g. 242 Donggyo-ro, Seoul"
                )}
                className="input-field mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                {t("제안 한마디", "Why go there?")}
              </label>
              <input
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder={t("왜 가고 싶은가요?", "Why do you want to go?")}
                className="input-field mt-1"
              />
            </div>

            <button type="submit" className="btn-primary w-full">
              <Plus className="h-4 w-4" />
              {t("파트너에게 제안하기", "Suggest it to my partner")}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
