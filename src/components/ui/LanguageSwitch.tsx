"use client";

import React from "react";
import type { Language } from "@/lib/language";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

// 지금 화면의 언어를 읽지 못해도 고를 수 있게 각 언어의 이름은 그 언어로 적는다.
const LANGUAGES: { id: Language; name: string }[] = [
  { id: "ko", name: "한국어" },
  { id: "en", name: "English" },
];

export function LanguageSwitch() {
  const { language, changeLanguage } = useAppStore();
  return (
    <div
      role="group"
      aria-label="언어 · Language"
      className="inline-flex w-fit shrink-0 rounded-xl border border-cream-300 bg-white p-0.5 text-xs font-semibold"
    >
      {LANGUAGES.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          lang={id}
          aria-pressed={language === id}
          onClick={() => changeLanguage(id)}
          className={cn(
            "rounded-lg px-3 py-2 transition",
            language === id
              ? "bg-rosewood-500 text-white"
              : "text-warmgray-600 hover:bg-cream-100"
          )}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
