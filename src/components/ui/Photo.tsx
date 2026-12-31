"use client";

import React, { useEffect, useRef, useState } from "react";
import { ImageIcon } from "lucide-react";
import { photoKey } from "@/lib/photo-ref";
import { getPhoto, onPhotoReceived } from "@/lib/storage";
import { cn } from "@/lib/utils";

const RECENT_COUNT = 30;
/** 최근에 본 사진. 화면을 오갈 때 깜빡이지 않게 한다. */
const recent = new Map<string, string>();

function remember(key: string, photo: string) {
  recent.delete(key);
  recent.set(key, photo);
  const [oldest] = recent.keys();
  if (recent.size > RECENT_COUNT) recent.delete(oldest);
}

/**
 * 기록에 적힌 사진 표시("photo:키")를 실제 사진으로 보여 준다.
 * 사진이 많아도 가볍도록 화면에 가까워질 때 읽는다. 묶음(data-photo-group) 안의 사진은 함께 읽는다.
 */
export function Photo({
  src,
  alt,
  className,
  waitingClassName,
}: {
  src: string;
  alt: string;
  className?: string;
  /** 사진이 없는 동안의 자리 크기. className에 크기가 없을 때 쓴다. */
  waitingClassName?: string;
}) {
  const key = photoKey(src) ?? "";
  const [loaded, setLoaded] = useState({ key, photo: recent.get(key) });
  const placeRef = useRef<HTMLSpanElement | null>(null);
  const photo = key ? loaded.key === key && loaded.photo : src;

  useEffect(() => {
    const place = placeRef.current;
    if (!key || !place) return;
    let active = true;
    const read = async () => {
      const found = await getPhoto(key).catch(() => undefined);
      if (!found || !active) return;
      remember(key, found);
      setLoaded({ key, photo: found });
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        void read();
      },
      { rootMargin: "800px" }
    );
    observer.observe(place.closest("[data-photo-group]") ?? place);
    // 다른 휴대폰에서 올린 사진은 기록보다 늦게 도착할 수 있다.
    const stopWaiting = onPhotoReceived(key, read);
    return () => {
      active = false;
      observer.disconnect();
      stopWaiting();
    };
  }, [key]);

  if (photo) return <img src={photo} alt={alt} className={className} />;
  return (
    <span
      ref={placeRef}
      role="img"
      aria-label={alt}
      className={cn(
        "flex items-center justify-center bg-cream-100 text-warmgray-300",
        className,
        waitingClassName
      )}
    >
      <ImageIcon className="h-6 w-6" />
    </span>
  );
}
