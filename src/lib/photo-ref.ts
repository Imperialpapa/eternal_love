/** 기록에 사진 대신 적어 두는 표시. 뒤에 붙은 키로 사진을 찾는다. */
const PREFIX = "photo:";

export const toPhotoRef = (key: string) => PREFIX + key;

/** 사진 표시에서 키를 꺼낸다. 표시가 아니면 null. */
export function photoKey(value: unknown): string | null {
  return typeof value === "string" && value.startsWith(PREFIX)
    ? value.slice(PREFIX.length)
    : null;
}
