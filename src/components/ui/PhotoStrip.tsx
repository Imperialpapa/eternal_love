"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Photo } from "@/components/ui/Photo";
import { t } from "@/lib/language";

/** 옆으로 넘겨 보는 사진 묶음. 누르면 잘리지 않은 전체 사진을 보여 준다. */
export function PhotoStrip({
  photos,
  alt,
}: {
  photos: string[];
  alt: string;
}) {
  const [opened, setOpened] = useState<string | null>(null);

  return (
    <div className="relative">
      <div
        data-photo-group
        className="flex aspect-[16/10] snap-x snap-mandatory overflow-x-auto bg-cream-100"
      >
        {photos.map((src, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setOpened(src)}
            aria-label={t(
              `${alt} 사진 ${i + 1} 크게 보기`,
              `${alt}: open photo ${i + 1}`
            )}
            className="h-full w-full shrink-0 snap-center"
          >
            <Photo src={src} alt="" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
      {photos.length > 1 && (
        <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/50 px-2.5 py-1 text-xs font-semibold text-white">
          {t(`${photos.length}장`, `${photos.length} photos`)}
        </span>
      )}
      {/* 카드의 배경 흐림 효과 안에서는 fixed가 화면 전체를 덮지 못해 body에 그린다. */}
      {opened &&
        createPortal(
          <button
            type="button"
            onClick={() => setOpened(null)}
            aria-label={t("사진 닫기", "Close photo")}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-2"
          >
            <Photo
              src={opened}
              alt={alt}
              className="max-h-full max-w-full object-contain"
            />
          </button>,
          document.body
        )}
    </div>
  );
}
