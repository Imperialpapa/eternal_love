import { t } from "@/lib/language";
import type { AnniversaryItem, AppState, UserProfile } from "@/types/domain";

export interface CoupleSetup {
  myName: string;
  partnerName: string;
  startedAt: string; // YYYY-MM-DD
}

/** 만난 날을 바꾸면 함께 바뀌어야 하는 기념일 */
export const FIRST_DAY_ANNIVERSARY_ID = "anniv-start";

const getFirstDayTitle = () => t("우리가 처음 만난 날", "The day we met");

/** 첫 기념일은 앱이 붙인 이름이라, 저장할 때와 상관없이 지금 언어로 보여 준다. */
export function getAnniversaryTitle({ id, title }: AnniversaryItem): string {
  return id === FIRST_DAY_ANNIVERSARY_ID ? getFirstDayTitle() : title;
}

function createProfile(
  id: string,
  nickname: string,
  avatarEmoji: string,
  avatarBg: string
): UserProfile {
  return {
    id,
    email: "",
    displayName: nickname,
    nickname,
    avatarEmoji,
    avatarBg,
    birthday: "",
    bio: "",
    defaultVisibility: "shared",
    aiConsent: { schedule: false, memories: false, emotions: false },
  };
}

/** 샘플 없이 두 사람의 이름과 만난 날만으로 시작하는 빈 공간 */
export function createEmptyState({
  myName,
  partnerName,
  startedAt,
}: CoupleSetup): AppState {
  return {
    currentUserId: "user-a",
    users: [
      createProfile("user-a", myName, "🐻", "#FDE8E8"),
      createProfile("user-b", partnerName, "🐰", "#E8F0E9"),
    ],
    couple: {
      id: "couple-local",
      coupleName: t(
        `${myName} ♥ ${partnerName}의 OUR DAYS`,
        `${myName} ♥ ${partnerName}'s OUR DAYS`
      ),
      startedAt,
      inviteCode: "",
      status: "pending",
      theme: "warm-rose",
      googleCalendarSync: false,
    },
    questions: [],
    answers: [],
    moods: [],
    gratitudes: [],
    anniversaries: [
      {
        id: FIRST_DAY_ANNIVERSARY_ID,
        title: getFirstDayTitle(),
        date: startedAt,
        isRecurringYearly: true,
      },
    ],
    messages: [],
    events: [],
    memories: [],
    cultureLogs: [],
    places: [],
    expenses: [],
    todos: [],
    notes: [],
    bucketLists: [],
    notifications: [],
  };
}

export const LIST_KEYS = [
  "questions",
  "answers",
  "moods",
  "gratitudes",
  "anniversaries",
  "messages",
  "events",
  "memories",
  "cultureLogs",
  "places",
  "expenses",
  "todos",
  "notes",
  "bucketLists",
  "notifications",
] as const satisfies readonly (keyof AppState)[];

/** 저장본이나 백업 파일을 앱 상태로 읽는다. OUR DAYS의 데이터가 아니면 null. */
export function parseAppState(raw: unknown): AppState | null {
  if (typeof raw !== "object" || raw === null) return null;
  const data = raw as Partial<AppState>;
  const users = Array.isArray(data.users) ? data.users : [];
  if (
    users.length !== 2 ||
    !users.every((u) => u?.id && u.nickname && u.aiConsent) ||
    !data.couple?.startedAt
  ) {
    return null;
  }
  const lists = Object.fromEntries(
    LIST_KEYS.map((key) => [key, Array.isArray(data[key]) ? data[key] : []])
  );
  const currentUserId = users.some((u) => u.id === data.currentUserId)
    ? data.currentUserId
    : users[0].id;
  return { ...data, ...lists, currentUserId } as AppState;
}
