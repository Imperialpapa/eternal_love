import { t } from "@/lib/language";
import type { AppNotification, NotificationType } from "@/types/domain";

/**
 * 알림은 보낸 사람이 아니라 보는 사람의 언어로 나와야 한다.
 * 그래서 문장 대신 종류와 내용만 저장하고, 보여 줄 때 문장을 만든다.
 */
const SENTENCES: Record<
  NotificationType,
  { title: (sender: string) => string; emptyBody?: () => string }
> = {
  question: {
    title: (sender) =>
      t(
        `${sender}님이 오늘의 질문에 답변했어요`,
        `${sender} answered today's question`
      ),
    emptyBody: () =>
      t("서로의 진심을 확인해 보세요.", "Open it to see each other's answers."),
  },
  mood: {
    title: (sender) =>
      t(`${sender}님이 오늘의 기분을 남겼어요`, `${sender} shared a mood`),
    emptyBody: () =>
      t("오늘의 기분 상태를 확인해 보세요.", "See how they feel today."),
  },
  gratitude: {
    title: (sender) =>
      t(
        `${sender}님이 감사 일기를 작성했어요`,
        `${sender} wrote a gratitude note`
      ),
  },
  message: {
    title: (sender) =>
      t(`${sender}님의 새 메시지`, `New message from ${sender}`),
    emptyBody: () => t("사진을 공유했어요", "Shared a photo"),
  },
  event: {
    title: (sender) =>
      t(`${sender}님이 새 일정을 등록했어요`, `${sender} added an event`),
  },
  anniversary: {
    title: () => t("기념일이 다가오고 있어요", "An anniversary is coming up"),
  },
  place: {
    title: (sender) =>
      t(
        `${sender}님이 가고 싶은 곳을 제안했어요`,
        `${sender} suggested a place`
      ),
  },
  expense: {
    title: (sender) =>
      t(`${sender}님이 공동 지출을 등록했어요`, `${sender} added an expense`),
  },
  memory: {
    title: (sender) =>
      t(`${sender}님이 새 추억을 남겼어요`, `${sender} saved a memory`),
  },
};

export function describeNotification(
  { type, title, body }: AppNotification,
  sender: string
): { title: string; body: string } {
  const sentence = SENTENCES[type];
  return {
    title: title ?? sentence.title(sender),
    body: body || sentence.emptyBody?.() || "",
  };
}
