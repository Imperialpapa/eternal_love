import { t } from "@/lib/language";

/** 앱이 놓인 하위 경로. GitHub Pages에서는 "/eternal_love", 그 밖에는 "". */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** API 라우트를 쓸 수 있는 배포인지. 정적 호스팅(GitHub Pages)에서는 false. */
export const HAS_SERVER = process.env.NEXT_PUBLIC_HAS_SERVER === "1";

export function isIOS(): boolean {
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    // iPadOS의 Safari는 자신을 Mac이라고 알린다.
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1)
  );
}

export function isInstalledApp(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches;
}

export function confirmDelete(title: string): boolean {
  return window.confirm(
    t(
      `'${title}' 항목을 삭제할까요?\n삭제하면 되돌릴 수 없어요.`,
      `Delete “${title}”?\nThis can't be undone.`
    )
  );
}

/** 파일로 저장하고, 사용자가 취소하지 않았으면 true를 돌려준다. */
export async function saveFile(
  name: string,
  type: string,
  content: string
): Promise<boolean> {
  const file = new File([content], name, { type });

  // 아이폰 홈 화면 앱은 다운로드 링크를 제대로 처리하지 못해 공유 창(파일에 저장)을 쓴다.
  if (isIOS() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return false;
    }
  }

  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
