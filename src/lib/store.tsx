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
  type Language,
} from "@/lib/language";
import { withTodayQuestion } from "@/lib/questions";
import { createInitialSeedState } from "@/lib/seed-data";
import { clearState, hasNewerState, loadState, saveState } from "@/lib/storage";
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

  // User & Couple actions
  switchActiveUser: () => void;
  updateCurrentUser: (patch: Partial<UserProfile>) => void;
  updateCouple: (patch: Partial<CoupleSpace>) => void;

  // Data lifecycle
  retryLoad: () => void;
  startCouple: (setup: CoupleSetup) => void;
  startWithSample: () => void;
  startOver: () => Promise<void>;
  exportAllDataJson: () => string;
  importDataJson: (json: string) => boolean;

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
}

const AppContext = createContext<AppContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<AppPhase>("loading");
  const [language, setLanguage] = useState<Language>("ko");
  const [state, setState] = useState<AppState>(() =>
    createEmptyState({ myName: "", partnerName: "", startedAt: getTodayStr() })
  );
  const [revision, setRevision] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const [today, setToday] = useState(getTodayStr);
  // 저장소에 있는 것과 같은 상태. 방금 읽은 기록을 다시 저장하지 않으려고 기억한다.
  const storedState = useRef<AppState | null>(null);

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
      setState(withTodayQuestion(saved, getTodayStr()));
      setRevision((n) => n + 1);
      setPhase("ready");
    } catch {
      setPhase("failed");
    }
  }, []);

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
  }, [phase, today]);

  // 휴대폰 앱은 며칠씩 켜져 있을 수 있어, 다시 볼 때마다 날짜와 저장본을 확인한다.
  useEffect(() => {
    if (phase !== "ready") return;
    const checkDate = () => setToday(getTodayStr());
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      checkDate();
      if (await hasNewerState().catch(() => false)) await load();
    };
    const timer = window.setInterval(checkDate, 60_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [phase, load]);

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
    setState(withTodayQuestion(next, getTodayStr()));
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

    changeLanguage: (next) => {
      rememberLanguage(next);
      showLanguage(next);
    },

    switchActiveUser: () => {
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
      await clearState();
      storedState.current = null;
      setPhase("onboarding");
    },

    exportAllDataJson: () => JSON.stringify(state, null, 2),

    importDataJson: (json) => {
      try {
        const imported = parseAppState(JSON.parse(json));
        if (!imported) return false;
        begin(imported);
        return true;
      } catch {
        return false;
      }
    },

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
      setState((prev) => {
        const msg: ChatMessage = {
          id: makeId("msg"),
          senderId: prev.currentUserId,
          type,
          content: trimmed,
          attachmentUrl,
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
      setState((prev) => {
        const next: MemoryItem = {
          ...memory,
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
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppStore must be used inside AppProvider");
  return ctx;
}
