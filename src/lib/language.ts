export type Language = "ko" | "en";

const STORAGE_KEY = "our_days_language";

// 화면 전체가 한 언어를 쓰므로, 날짜 형식 같은 보조 함수에서도 바로 쓰도록 모듈에 둔다.
// 미리 그려 둔 HTML이 한국어라 처음 값도 한국어이고, 앱이 시작될 때 applyLanguage로 정한다.
let current: Language = "ko";

/** 지금 언어의 문구를 고른다. */
export function t(ko: string, en: string): string {
  return current === "ko" ? ko : en;
}

/** 영어 문구에서 단수와 복수를 구별한다. plural(2, "photo") → "2 photos" */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** 이 기기에서 고른 언어. 고른 적이 없으면 기기의 언어를 따른다. */
export function getPreferredLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "ko" || saved === "en") return saved;
  } catch {
    // 저장소를 막아 둔 브라우저에서는 기기의 언어를 쓴다.
  }
  return navigator.language.toLowerCase().startsWith("ko") ? "ko" : "en";
}

export function rememberLanguage(language: Language): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // 기억하지 못해도 이번에는 고른 언어로 보여 준다.
  }
}

export function applyLanguage(language: Language): void {
  current = language;
  document.documentElement.lang = language;
}
