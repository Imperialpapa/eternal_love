"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  AnniversaryItem,
  AppNotification,
  AppState,
  BucketListItem,
  CalendarEvent,
  ChatMessage,
  CoupleSpace,
  CultureLogItem,
  ExpenseItem,
  GratitudeNote,
  MemoryItem,
  MoodType,
  PlaceItem,
  SharedNote,
  SharedTodo,
  UserProfile,
  Visibility,
} from "@/types/domain";
import { BASE_PATH } from "@/lib/browser";
import {
  FIRST_DAY_ANNIVERSARY_ID,
  createEmptyState,
  parseAppState,
  type CoupleSetup,
} from "@/lib/initial-state";
import {
  applyLanguage,
  getPreferredLanguage,
  rememberLanguage,
  t,
  type Language,
} from "@/lib/language";
import { withTodayQuestion } from "@/lib/questions";
import { createInitialSeedState } from "@/lib/seed-data";
import {
  addPhoto,
  attachPhotos,
  clearSession,
  clearState,
  detachPhotos,
  getMissingPhotoKeys,
  hasNewerState,
  loadState,
  saveState,
} from "@/lib/storage";
import {
  ServerError,
  createCouple,
  downloadAll,
  joinCouple,
  leaveCouple,
} from "@/lib/sync/api";
import {
  startEngine,
  type SyncEngine,
  type SyncStatus,
} from "@/lib/sync/engine";
import {
  addLocalRecords,
  stateFromServer,
  withSync,
  withoutSync,
} from "@/lib/sync/records";
import { formatKRW, getTodayStr } from "@/lib/utils";

/**
 * loading: 저장된 기록을 읽는 중 / onboarding: 저장된 기록이 없음
 * ready: 사용 가능 / failed: 기록이 있는데 읽지 못함(덮어쓰지 않도록 멈춘다)
 */
type AppPhase = "loading" | "onboarding" | "ready" | "failed";

interface AppContextValue {
  phase: AppPhase;
  /** 기록을 통째로 새로 읽을 때마다 커진다. 열려 있던 양식을 새로 그릴 때 쓴다. */
  revision: number;
  saveFailed: boolean;
  language: Language;
  changeLanguage: (language: Language) => void;
  state: AppState;
  currentUser: UserProfile;
  partnerUser: UserProfile;
  unreadNotificationsCount: number;
  /** 두 휴대폰을 연결했을 때, 서버와 맞춰진 정도 */
  syncStatus: SyncStatus;

  // User & Couple actions
  switchActiveUser: () => void;
  updateCurrentUser: (patch: Partial<UserProfile>) => void;
  updateCouple: (patch: Partial<CoupleSpace>) => void;

  // Data lifecycle
  retryLoad: () => void;
  startCouple: (setup: CoupleSetup) => void;
  startWithSample: () => void;
  startOver: () => Promise<void>;
  /** missingPhotos: 다른 휴대폰에서 아직 도착하지 않아 백업에 넣지 못한 사진 수 */
  exportAllDataJson: () => Promise<{ json: string; missingPhotos: number }>;
  importDataJson: (json: string) => boolean;

  // Two-phone sync. 실패하면 화면에 보여 줄 설명이 담긴 ServerError를 던진다.
  /** 이 휴대폰의 기록으로 함께 쓰는 공간을 만든다. me는 이 휴대폰을 쓰는 사람 */
  createSpace: (me: string) => Promise<void>;
  /** 초대 코드로 상대방의 공간에 들어간다. keepMine이면 이 휴대폰의 기록을 더한다. */
  joinSpace: (code: string, keepMine: boolean) => Promise<void>;
  /** 연결을 끊는다. 기록은 이 휴대폰에 남는다. */
  leaveSpace: () => Promise<void>;
  /** 서버에 알릴 수 없을 때, 이 휴대폰에서만 연결을 지운다. */
  forgetSpace: () => Promise<void>;
  /** 기다리지 않고 지금 서버와 맞춘다. */
  syncNow: () => void;

  // Story actions
  submitQuestionAnswer: (questionId: string, content: string) => void;
  setTodayMood: (mood: MoodType, shortMessage: string, visibility?: Visibility) => void;
  addGratitude: (content: string) => void;
  toggleGratitudeLike: (id: string) => void;
  addAnniversary: (item: Omit<AnniversaryItem, "id">) => void;
  deleteAnniversary: (id: string) => void;
  sendMessage: (
    content: string,
    type?: ChatMessage["type"],
    attachmentUrl?: string
  ) => void;

  // Calendar actions
  addEvent: (event: Omit<CalendarEvent, "id" | "ownerId">) => void;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;
  toggleEventChecklist: (eventId: string, checklistId: string) => void;
  addEventChecklistItem: (eventId: string, text: string) => void;

  // Memory & Archive actions
  addMemory: (memory: Omit<MemoryItem, "id" | "authorId" | "createdAt">) => void;
  deleteMemory: (id: string) => void;
  addCultureLog: (item: Omit<CultureLogItem, "id">) => void;
  deleteCultureLog: (id: string) => void;

  // Place actions
  addPlace: (place: Omit<PlaceItem, "id" | "proposedBy" | "createdAt" | "status">) => void;
  approvePlace: (id: string) => void;
  markPlaceVisited: (id: string, rating: number, review: string) => void;
  deletePlace: (id: string) => void;

  // Living actions
  addExpense: (expense: Omit<ExpenseItem, "id">) => void;
  toggleExpenseSettled: (id: string) => void;
  settleAllExpenses: () => void;
  deleteExpense: (id: string) => void;
  addTodo: (todo: Omit<SharedTodo, "id" | "createdAt" | "isCompleted">) => void;
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
  addNote: (title: string, content: string) => void;
  toggleNotePin: (id: string) => void;
  deleteNote: (id: string) => void;

  // Future / Bucket list actions
  addBucketItem: (item: Omit<BucketListItem, "id">) => void;
  updateBucketItem: (id: string, patch: Partial<BucketListItem>) => void;
  deleteBucketItem: (id: string) => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  /** 대화를 보고 있을 때 부른다. */
  markChatRead: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<AppPhase>("loading");
  const [language, setLanguage] = useState<Language>("ko");
  const [state, renderState] = useState<AppState>(() =>
    createEmptyState({ myName: "", partnerName: "", startedAt: getTodayStr() })
  );
  // 화면을 다시 그리기 전에도 동기화가 바로 읽을 수 있는 가장 새로운 상태
  const latest = useRef(state);
  const [revision, setRevision] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const [today, setToday] = useState(getTodayStr);
  // 저장소에 있는 것과 같은 상태. 방금 읽은 기록을 다시 저장하지 않으려고 기억한다.
  const storedState = useRef<AppState | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    kind: "connecting",
  });
  const engine = useRef<SyncEngine | null>(null);
  // 창을 여러 개 열었을 때 마지막에 본 창인지. 그 창에서만 서버와 맞춘다.
  const [isActiveWindow, setIsActiveWindow] = useState(false);

  const setState = useCallback((change: (prev: AppState) => AppState) => {
    latest.current = change(latest.current);
    renderState(latest.current);
  }, []);

  const showSyncStatus = useCallback((next: SyncStatus) => {
    setSyncStatus((prev) =>
      prev.kind === next.kind && prev.describe?.() === next.describe?.()
        ? prev
        : next
    );
  }, []);

  const showLanguage = useCallback((next: Language) => {
    applyLanguage(next);
    setLanguage(next);
  }, []);

  const load = useCallback(async () => {
    try {
      const raw = await loadState();
      if (raw == null) {
        setPhase("onboarding");
        return;
      }
      const saved = parseAppState(raw);
      if (!saved) throw new Error("저장된 기록의 형식이 올바르지 않습니다.");
      storedState.current = saved;
      setState(() => withTodayQuestion(detachPhotos(saved), getTodayStr()));
      setRevision((n) => n + 1);
      setPhase("ready");
    } catch {
      setPhase("failed");
    }
  }, [setState]);

  useEffect(() => {
    showLanguage(getPreferredLanguage());
    void load();
  }, [showLanguage, load]);

  useEffect(() => {
    if (phase !== "ready" || state === storedState.current) return;
    storedState.current = state;
    void saveState(state, (ok) => setSaveFailed(!ok));
  }, [phase, state]);

  // 날짜가 바뀌면 오늘의 질문을 새로 넣는다.
  useEffect(() => {
    if (phase === "ready") setState((prev) => withTodayQuestion(prev, today));
  }, [phase, today, setState]);

  // 휴대폰 앱은 며칠씩 켜져 있을 수 있어, 다시 볼 때마다 날짜와 저장본을 확인한다.
  useEffect(() => {
    if (phase !== "ready") return;
    // 다른 창은 이 창이 저장한 기록을 모르므로, 서버에서 받은 것을 덧쓰지 않게 쉬게 한다.
    const otherWindows =
      "BroadcastChannel" in window ? new BroadcastChannel("our-days") : null;
    otherWindows?.addEventListener("message", () => setIsActiveWindow(false));

    const checkDate = () => setToday(getTodayStr());
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      checkDate();
      otherWindows?.postMessage("active");
      if (await hasNewerState().catch(() => false)) await load();
      setIsActiveWindow(true);
    };
    const onVisibilityChange = () =>
      void refresh().then(() => {
        if (document.visibilityState === "visible") engine.current?.syncNow();
      });
    const timer = window.setInterval(checkDate, 60_000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", refresh);
    void refresh();
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", refresh);
      otherWindows?.close();
    };
  }, [phase, load]);

  // 연결된 동안 서버와 계속 맞춘다.
  const coupleId = state.sync?.coupleId;
  useEffect(() => {
    if (phase !== "ready" || !coupleId || !isActiveWindow) return;
    const started = startEngine({
      getState: () => latest.current,
      setState,
      onStatus: showSyncStatus,
    });
    engine.current = started;
    return () => {
      started.stop();
      engine.current = null;
    };
  }, [phase, coupleId, isActiveWindow, setState, showSyncStatus]);

  useEffect(() => {
    engine.current?.notifyChange();
  }, [state]);

  // 저장 공간이 부족할 때 브라우저가 기록을 먼저 지우지 않도록 요청한다.
  useEffect(() => {
    if (phase === "ready") navigator.storage?.persist?.().catch(() => {});
  }, [phase]);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register(`${BASE_PATH}/sw.js`).catch(() => {});
    }
  }, []);

  const begin = (next: AppState) => {
    setState(() => withTodayQuestion(detachPhotos(next), getTodayStr()));
    setRevision((n) => n + 1);
    setPhase("ready");
  };

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? state.users[0],
    [state.users, state.currentUserId]
  );

  const partnerUser = useMemo(
    () => state.users.find((u) => u.id !== state.currentUserId) ?? state.users[1],
    [state.users, state.currentUserId]
  );

  const pushPartnerNotification = (
    prev: AppState,
    type: AppNotification["type"],
    body: string,
    targetUrl: string
  ): AppNotification[] => {
    const partner = prev.users.find((u) => u.id !== prev.currentUserId) ?? prev.users[1];
    const next: AppNotification = {
      id: makeId("noti"),
      recipientId: partner.id,
      type,
      body,
      targetUrl,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    return [next, ...prev.notifications].slice(0, 30);
  };

  const value: AppContextValue = {
    phase,
    revision,
    saveFailed,
    language,
    state,
    currentUser,
    partnerUser,
    unreadNotificationsCount: state.notifications.filter(
      (n) => n.recipientId === currentUser.id && !n.isRead
    ).length,
    syncStatus,

    changeLanguage: (next) => {
      rememberLanguage(next);
      showLanguage(next);
    },

    switchActiveUser: () => {
      // 연결한 뒤에는 휴대폰마다 주인이 정해져 있다.
      if (latest.current.sync) return;
      setState((prev) => ({
        ...prev,
        currentUserId:
          prev.currentUserId === prev.users[0].id
            ? prev.users[1].id
            : prev.users[0].id,
      }));
    },

    updateCurrentUser: (patch) => {
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === prev.currentUserId ? { ...u, ...patch } : u
        ) as [UserProfile, UserProfile],
      }));
    },

    updateCouple: (patch) => {
      setState((prev) => ({
        ...prev,
        couple: { ...prev.couple, ...patch },
        anniversaries: patch.startedAt
          ? prev.anniversaries.map((a) =>
              a.id === FIRST_DAY_ANNIVERSARY_ID
                ? { ...a, date: patch.startedAt as string }
                : a
            )
          : prev.anniversaries,
      }));
    },

    retryLoad: () => {
      setPhase("loading");
      void load();
    },

    startCouple: (setup) => begin(createEmptyState(setup)),

    startWithSample: () => begin(createInitialSeedState()),

    startOver: async () => {
      // 지우는 동안 도착한 기록이 다시 저장되지 않도록 먼저 멈춘다.
      setPhase("loading");
      try {
        await clearState();
        storedState.current = null;
        setState(withoutSync);
        setPhase("onboarding");
      } catch (err) {
        setPhase(phase);
        throw err;
      }
    },

    exportAllDataJson: async () => {
      const records = withoutSync(latest.current);
      return {
        json: JSON.stringify(await attachPhotos(records), null, 2),
        missingPhotos: (await getMissingPhotoKeys(records)).length,
      };
    },

    importDataJson: (json) => {
      try {
        const imported = parseAppState(JSON.parse(json));
        if (!imported || latest.current.sync) return false;
        begin(withoutSync(imported));
        return true;
      } catch {
        return false;
      }
    },

    createSpace: async (me) => {
      const other = me === currentUser.id ? partnerUser.id : currentUser.id;
      const id = await createCouple(me, other);
      setSyncStatus({ kind: "connecting" });
      setState((prev) => withSync({ ...prev, currentUserId: me }, id));
    },

    joinSpace: async (code, keepMine) => {
      const { coupleId: id, person } = await joinCouple(code);
      const local = latest.current;
      // 끊어졌던 공간에 돌아왔으면 마지막으로 맞춘 데서 이어 간다.
      // 처음부터 합치면 그사이 상대방이 지운 기록이 되살아난다.
      if (local.sync?.coupleId === id && local.currentUserId === person) {
        engine.current?.syncNow();
        return;
      }
      const shared = stateFromServer(id, person, await downloadAll());
      if (!shared) {
        throw new ServerError("refused", () =>
          t(
            "상대방의 기록이 아직 서버에 올라오지 않았어요. 상대방 휴대폰에서 앱을 열어 둔 채, 잠시 뒤 같은 코드로 다시 해 주세요.",
            "Your partner's records haven't reached the server yet. Keep the app open on their phone and try the same code again in a moment."
          )
        );
      }
      setSyncStatus({ kind: "connecting" });
      // 첫 화면에서 들어온 휴대폰에는 합칠 기록이 없고, 이름도 비어 있다.
      const hasRecords = phase === "ready";
      begin(
        hasRecords && keepMine
          ? addLocalRecords(shared, withoutSync(latest.current))
          : shared
      );
    },

    leaveSpace: async () => {
      if (coupleId) await leaveCouple(coupleId);
      setState(withoutSync);
    },

    forgetSpace: async () => {
      await clearSession();
      setState(withoutSync);
    },

    syncNow: () => engine.current?.syncNow(),

    submitQuestionAnswer: (questionId, content) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      setState((prev) => {
        const existingIdx = prev.answers.findIndex(
          (a) => a.questionId === questionId && a.userId === prev.currentUserId
        );
        const updatedAnswers =
          existingIdx >= 0
            ? prev.answers.map((a, idx) =>
                idx === existingIdx ? { ...a, content: trimmed } : a
              )
            : [
                ...prev.answers,
                {
                  id: makeId("ans"),
                  questionId,
                  userId: prev.currentUserId,
                  content: trimmed,
                  createdAt: new Date().toISOString(),
                },
              ];

        return {
          ...prev,
          answers: updatedAnswers,
          notifications: pushPartnerNotification(
            prev,
            "question",
            "",
            "/story"
          ),
        };
      });
    },

    setTodayMood: (mood, shortMessage, visibility = "shared") => {
      const today = getTodayStr();
      setState((prev) => {
        const existingIdx = prev.moods.findIndex(
          (m) => m.userId === prev.currentUserId && m.date === today
        );
        const nextEntry = {
          id: existingIdx >= 0 ? prev.moods[existingIdx].id : makeId("mood"),
          userId: prev.currentUserId,
          date: today,
          mood,
          shortMessage: shortMessage.trim(),
          visibility,
          createdAt: new Date().toISOString(),
        };
        const moods =
          existingIdx >= 0
            ? prev.moods.map((m, idx) => (idx === existingIdx ? nextEntry : m))
            : [nextEntry, ...prev.moods];

        return {
          ...prev,
          moods,
          notifications:
            visibility === "shared"
              ? pushPartnerNotification(
                  prev,
                  "mood",
                  shortMessage.trim(),
                  "/story"
                )
              : prev.notifications,
        };
      });
    },

    addGratitude: (content) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      setState((prev) => {
        const note: GratitudeNote = {
          id: makeId("grat"),
          authorId: prev.currentUserId,
          date: getTodayStr(),
          content: trimmed,
          likedByPartner: false,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          gratitudes: [note, ...prev.gratitudes],
          notifications: pushPartnerNotification(
            prev,
            "gratitude",
            trimmed.slice(0, 60),
            "/story"
          ),
        };
      });
    },

    toggleGratitudeLike: (id) => {
      setState((prev) => ({
        ...prev,
        gratitudes: prev.gratitudes.map((g) =>
          g.id === id ? { ...g, likedByPartner: !g.likedByPartner } : g
        ),
      }));
    },

    addAnniversary: (item) => {
      setState((prev) => ({
        ...prev,
        anniversaries: [...prev.anniversaries, { ...item, id: makeId("anniv") }],
      }));
    },

    deleteAnniversary: (id) => {
      setState((prev) => ({
        ...prev,
        anniversaries: prev.anniversaries.filter((a) => a.id !== id),
      }));
    },

    sendMessage: (content, type = "text", attachmentUrl) => {
      const trimmed = content.trim();
      if (!trimmed && !attachmentUrl) return;
      const photo = attachmentUrl && addPhoto(attachmentUrl);
      setState((prev) => {
        const msg: ChatMessage = {
          id: makeId("msg"),
          senderId: prev.currentUserId,
          type,
          content: trimmed,
          attachmentUrl: photo,
          isRead: false,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          messages: [...prev.messages, msg],
          notifications: pushPartnerNotification(
            prev,
            "message",
            trimmed.slice(0, 50),
            "/story?tab=chat"
          ),
        };
      });
    },

    addEvent: (event) => {
      setState((prev) => {
        const next: CalendarEvent = {
          ...event,
          id: makeId("ev"),
          ownerId: prev.currentUserId,
          source: "ourdays",
        };
        return {
          ...prev,
          events: [...prev.events, next],
          notifications:
            event.visibility === "shared"
              ? pushPartnerNotification(
                  prev,
                  "event",
                  `${event.title} (${event.startDate})`,
                  "/calendar"
                )
              : prev.notifications,
        };
      });
    },

    updateEvent: (id, patch) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }));
    },

    deleteEvent: (id) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.filter((e) => e.id !== id),
      }));
    },

    toggleEventChecklist: (eventId, checklistId) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId
            ? {
                ...e,
                checklist: e.checklist.map((c) =>
                  c.id === checklistId ? { ...c, done: !c.done } : c
                ),
              }
            : e
        ),
      }));
    },

    addEventChecklistItem: (eventId, text) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId
            ? {
                ...e,
                checklist: [
                  ...e.checklist,
                  { id: makeId("chk"), text: trimmed, done: false },
                ],
              }
            : e
        ),
      }));
    },

    addMemory: (memory) => {
      const photos = memory.photos.map(addPhoto);
      setState((prev) => {
        const next: MemoryItem = {
          ...memory,
          photos,
          id: makeId("mem"),
          authorId: prev.currentUserId,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          memories: [next, ...prev.memories],
          notifications:
            memory.visibility === "shared"
              ? pushPartnerNotification(
                  prev,
                  "memory",
                  memory.title,
                  "/memories"
                )
              : prev.notifications,
        };
      });
    },

    deleteMemory: (id) => {
      setState((prev) => ({
        ...prev,
        memories: prev.memories.filter((m) => m.id !== id),
      }));
    },

    addCultureLog: (item) => {
      setState((prev) => ({
        ...prev,
        cultureLogs: [{ ...item, id: makeId("cul") }, ...prev.cultureLogs],
      }));
    },

    deleteCultureLog: (id) => {
      setState((prev) => ({
        ...prev,
        cultureLogs: prev.cultureLogs.filter((c) => c.id !== id),
      }));
    },

    addPlace: (place) => {
      setState((prev) => {
        const next: PlaceItem = {
          ...place,
          id: makeId("plc"),
          proposedBy: prev.currentUserId,
          status: "proposed",
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          places: [next, ...prev.places],
          notifications: pushPartnerNotification(
            prev,
            "place",
            place.name,
            "/places"
          ),
        };
      });
    },

    approvePlace: (id) => {
      setState((prev) => ({
        ...prev,
        places: prev.places.map((p) =>
          p.id === id
            ? { ...p, status: "wishlist", approvedBy: prev.currentUserId }
            : p
        ),
      }));
    },

    markPlaceVisited: (id, rating, review) => {
      setState((prev) => ({
        ...prev,
        places: prev.places.map((p) =>
          p.id === id
            ? {
                ...p,
                status: "visited",
                rating,
                review,
                visitedAt: getTodayStr(),
              }
            : p
        ),
      }));
    },

    deletePlace: (id) => {
      setState((prev) => ({
        ...prev,
        places: prev.places.filter((p) => p.id !== id),
      }));
    },

    addExpense: (expense) => {
      setState((prev) => {
        return {
          ...prev,
          expenses: [{ ...expense, id: makeId("exp") }, ...prev.expenses],
          notifications: pushPartnerNotification(
            prev,
            "expense",
            `${expense.title} · ${formatKRW(expense.amount)}`,
            "/living"
          ),
        };
      });
    },

    toggleExpenseSettled: (id) => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) =>
          e.id === id ? { ...e, isSettled: !e.isSettled } : e
        ),
      }));
    },

    settleAllExpenses: () => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) => ({ ...e, isSettled: true })),
      }));
    },

    deleteExpense: (id) => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
    },

    addTodo: (todo) => {
      setState((prev) => ({
        ...prev,
        todos: [
          {
            ...todo,
            id: makeId("todo"),
            isCompleted: false,
            createdAt: new Date().toISOString(),
          },
          ...prev.todos,
        ],
      }));
    },

    toggleTodo: (id) => {
      setState((prev) => ({
        ...prev,
        todos: prev.todos.map((t) =>
          t.id === id ? { ...t, isCompleted: !t.isCompleted } : t
        ),
      }));
    },

    deleteTodo: (id) => {
      setState((prev) => ({
        ...prev,
        todos: prev.todos.filter((t) => t.id !== id),
      }));
    },

    addNote: (title, content) => {
      if (!title.trim()) return;
      setState((prev) => ({
        ...prev,
        notes: [
          {
            id: makeId("note"),
            authorId: prev.currentUserId,
            title: title.trim(),
            content: content.trim(),
            pinned: false,
            updatedAt: new Date().toISOString(),
          },
          ...prev.notes,
        ],
      }));
    },

    toggleNotePin: (id) => {
      setState((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === id ? { ...n, pinned: !n.pinned } : n
        ),
      }));
    },

    deleteNote: (id) => {
      setState((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }));
    },

    addBucketItem: (item) => {
      setState((prev) => ({
        ...prev,
        bucketLists: [{ ...item, id: makeId("bkt") }, ...prev.bucketLists],
      }));
    },

    updateBucketItem: (id, patch) => {
      setState((prev) => ({
        ...prev,
        bucketLists: prev.bucketLists.map((b) =>
          b.id === id ? { ...b, ...patch } : b
        ),
      }));
    },

    deleteBucketItem: (id) => {
      setState((prev) => ({
        ...prev,
        bucketLists: prev.bucketLists.filter((b) => b.id !== id),
      }));
    },

    markNotificationRead: (id) => {
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === id ? { ...n, isRead: true } : n
        ),
      }));
    },

    markAllNotificationsRead: () => {
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.recipientId === prev.currentUserId ? { ...n, isRead: true } : n
        ),
      }));
    },

    markChatRead: () => {
      setState((prev) => {
        const isNew = (n: AppNotification) =>
          n.type === "message" && n.recipientId === prev.currentUserId && !n.isRead;
        if (!prev.notifications.some(isNew)) return prev;
        return {
          ...prev,
          notifications: prev.notifications.map((n) =>
            isNew(n) ? { ...n, isRead: true } : n
          ),
        };
      });
    },
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppStore must be used inside AppProvider");
  return ctx;
}
