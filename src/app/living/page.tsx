"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  CheckSquare,
  Pin,
  Plus,
  Square,
  StickyNote,
  Trash2,
  Wallet,
} from "lucide-react";
import { EmptyHint } from "@/components/ui/EmptyHint";
import { confirmDelete } from "@/lib/browser";
import { t } from "@/lib/language";
import { useAppStore } from "@/lib/store";
import { cn, computeSettlement, formatKRW, getTodayStr } from "@/lib/utils";
import type { ExpenseCategory } from "@/types/domain";

const EXPENSE_LABELS: Record<ExpenseCategory, () => string> = {
  date: () => t("데이트", "Dates"),
  food: () => t("식비", "Food"),
  travel: () => t("여행", "Travel"),
  living: () => t("생활비", "Household"),
  gift: () => t("선물", "Gifts"),
  etc: () => t("기타", "Other"),
};

type LivingTab = "expenses" | "todos" | "notes";

export default function LivingPage() {
  const {
    state,
    currentUser,
    addExpense,
    toggleExpenseSettled,
    settleAllExpenses,
    deleteExpense,
    addTodo,
    toggleTodo,
    deleteTodo,
    addNote,
    toggleNotePin,
    deleteNote,
  } = useAppStore();

  const [tab, setTab] = useState<LivingTab>("expenses");
  const today = getTodayStr();

  // Expense form
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expCategory, setExpCategory] = useState<ExpenseCategory>("date");
  const [expPayerId, setExpPayerId] = useState(currentUser.id);
  const [expSplitRatio, setExpSplitRatio] = useState(0.5);
  const [expDate, setExpDate] = useState(today);
  const [expMemo, setExpMemo] = useState("");

  // Todo form
  const [todoTitle, setTodoTitle] = useState("");
  const [todoAssignee, setTodoAssignee] = useState<string>("both");
  const [todoDueDate, setTodoDueDate] = useState(today);

  // Note form
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");

  const settlement = useMemo(
    () =>
      computeSettlement(state.expenses, state.users[0].id, state.users[1].id),
    [state.expenses, state.users]
  );

  const transferFromUser = state.users.find(
    (u) => u.id === settlement.transferFrom
  );
  const transferToUser = state.users.find(
    (u) => u.id === settlement.transferTo
  );

  const sortedNotes = useMemo(
    () =>
      [...state.notes].sort((a, b) => Number(b.pinned) - Number(a.pinned)),
    [state.notes]
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-rosewood-500">
          {t("Shared Living · 공동 생활", "Shared Living")}
        </p>
        <h1 className="mt-1 font-serif text-2xl font-bold text-warmgray-900">
          {t(
            "투명하고 편안한 두 사람의 생활 관리",
            "Everyday life for two, open and easy"
          )}
        </h1>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          {
            id: "expenses",
            label: t("공동 지출 & 정산", "Shared expenses"),
            icon: Wallet,
          },
          { id: "todos", label: t("함께 할 일", "To-dos"), icon: CheckSquare },
          {
            id: "notes",
            label: t("공동 메모", "Shared notes"),
            icon: StickyNote,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as LivingTab)}
              className={cn(
                "inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition",
                tab === item.id
                  ? "bg-rosewood-500 text-white shadow-card"
                  : "bg-white border border-cream-200 text-warmgray-600 hover:bg-cream-50"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Expenses & Auto Settlement */}
      {tab === "expenses" && (
        <div className="space-y-6">
          {/* Settlement Summary Banner */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="card-surface p-5">
              <p className="text-xs font-semibold text-warmgray-500">
                {t("누적 공동 지출", "Shared expenses so far")}
              </p>
              <p className="mt-1.5 text-2xl font-bold text-warmgray-900">
                {formatKRW(settlement.totalAmount)}
              </p>
              <p className="mt-1 text-xs text-warmgray-500">
                {state.users[0].nickname} {formatKRW(settlement.userAPaid)} ·{" "}
                {state.users[1].nickname} {formatKRW(settlement.userBPaid)}
              </p>
            </div>

            <div className="card-surface p-5">
              <p className="text-xs font-semibold text-warmgray-500">
                {t("미정산 금액 합계", "Not settled yet")}
              </p>
              <p className="mt-1.5 text-2xl font-bold text-amber-700">
                {formatKRW(settlement.unsettledAmount)}
              </p>
              <p className="mt-1 text-xs text-warmgray-500">
                {t("미정산", "Open:")}{" "}
                {state.expenses.filter((e) => !e.isSettled).length}
                {t("건", "")}
              </p>
            </div>

            <div className="rounded-3xl border border-rosewood-200 bg-gradient-to-br from-rosewood-50 to-cream-50 p-5 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-rosewood-600">
                  {t("자동 정산 가이드", "How to settle up")}
                </p>
                {settlement.transferAmount > 0 &&
                transferFromUser &&
                transferToUser ? (
                  <p className="mt-1.5 text-base font-bold text-warmgray-900">
                    {transferFromUser.avatarEmoji} {transferFromUser.nickname} →{" "}
                    {transferToUser.avatarEmoji} {transferToUser.nickname}
                    {t("님께", "")}{" "}
                    <span className="text-rosewood-600">
                      {formatKRW(settlement.transferAmount)}
                    </span>
                  </p>
                ) : (
                  <p className="mt-1.5 text-base font-bold text-sage-600">
                    {t(
                      "모든 공동 지출이 깔끔하게 정산되었어요 ✨",
                      "All shared expenses are settled ✨"
                    )}
                  </p>
                )}
              </div>
              {settlement.transferAmount > 0 && (
                <button
                  onClick={() =>
                    window.confirm(
                      t(
                        "정산 대기 중인 지출을 모두 정산 완료로 바꿀까요?",
                        "Mark all open expenses as settled?"
                      )
                    ) && settleAllExpenses()
                  }
                  className="mt-3 btn-primary text-xs py-2"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t("전체 정산 완료 처리", "Mark all as settled")}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Expense List */}
            <div className="lg:col-span-7 space-y-2.5">
              {state.expenses.length === 0 && (
                <EmptyHint>
                  {t("아직 기록한 지출이 없어요.", "No expenses yet.")}
                </EmptyHint>
              )}
              {state.expenses.map((exp) => {
                const payer =
                  state.users.find((u) => u.id === exp.payerId) ?? currentUser;
                return (
                  <div
                    key={exp.id}
                    className="card-surface p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="pill-badge bg-cream-100 text-warmgray-700">
                          {EXPENSE_LABELS[exp.category]()}
                        </span>
                        <span className="text-xs text-warmgray-500">
                          {exp.date} · {t("결제", "Paid by")}:{" "}
                          {payer.avatarEmoji} {payer.nickname}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-warmgray-900">
                        {exp.title}
                      </p>
                      {exp.memo && (
                        <p className="text-xs text-warmgray-500">{exp.memo}</p>
                      )}
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <p className="text-base font-bold text-warmgray-900">
                        {formatKRW(exp.amount)}
                      </p>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => toggleExpenseSettled(exp.id)}
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition",
                            exp.isSettled
                              ? "bg-sage-100 text-sage-600"
                              : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                          )}
                        >
                          {exp.isSettled
                            ? t("정산 완료", "Settled")
                            : t("정산 대기", "Not settled")}
                        </button>
                        <button
                          onClick={() =>
                            confirmDelete(exp.title) && deleteExpense(exp.id)
                          }
                          aria-label={t(
                            `${exp.title} 삭제`,
                            `Delete ${exp.title}`
                          )}
                          className="p-1.5 text-warmgray-400 hover:text-rosewood-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add Expense Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!expTitle.trim() || !expAmount) return;
                addExpense({
                  title: expTitle.trim(),
                  amount: Number(expAmount),
                  category: expCategory,
                  payerId: expPayerId,
                  splitRatio: expSplitRatio,
                  date: expDate,
                  isSettled: false,
                  memo: expMemo.trim(),
                });
                setExpTitle("");
                setExpAmount("");
                setExpMemo("");
              }}
              className="card-surface p-5 lg:col-span-5 space-y-3.5 h-fit"
            >
              <h2 className="text-base font-bold text-warmgray-900">
                {t("공동 지출 기록", "Add a shared expense")}
              </h2>
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  {t("지출 내역", "What for")}
                </label>
                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder={t(
                    "예: 주말 성수동 디너",
                    "e.g. Dinner in Seongsu"
                  )}
                  className="input-field mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-warmgray-600">
                    {t("금액 (원)", "Amount (₩)")}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="54000"
                    className="input-field mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-warmgray-600">
                    {t("카테고리", "Category")}
                  </label>
                  <select
                    value={expCategory}
                    onChange={(e) =>
                      setExpCategory(e.target.value as ExpenseCategory)
                    }
                    className="input-field mt-1"
                  >
                    {(Object.keys(EXPENSE_LABELS) as ExpenseCategory[]).map(
                      (c) => (
                        <option key={c} value={c}>
                          {EXPENSE_LABELS[c]()}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-warmgray-600">
                    {t("결제한 사람", "Paid by")}
                  </label>
                  <select
                    value={expPayerId}
                    onChange={(e) => setExpPayerId(e.target.value)}
                    className="input-field mt-1"
                  >
                    {state.users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.avatarEmoji} {u.nickname}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-warmgray-600">
                    {t("분담 비율", "Split")}
                  </label>
                  <select
                    value={expSplitRatio}
                    onChange={(e) => setExpSplitRatio(Number(e.target.value))}
                    className="input-field mt-1"
                  >
                    <option value={0.5}>{t("반반", "50 : 50")}</option>
                    <option value={0.7}>
                      {t("결제자 70%", "Payer 70%")}
                    </option>
                    <option value={1}>
                      {t("결제자 전액", "Payer 100%")}
                    </option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-warmgray-600">
                    {t("날짜", "Date")}
                  </label>
                  <input
                    type="date"
                    required
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="input-field mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-warmgray-600">
                    {t("메모", "Note")}
                  </label>
                  <input
                    type="text"
                    value={expMemo}
                    onChange={(e) => setExpMemo(e.target.value)}
                    placeholder={t("선택 사항", "Optional")}
                    className="input-field mt-1"
                  />
                </div>
              </div>

              <button type="submit" className="btn-primary w-full">
                <Plus className="h-4 w-4" /> {t("지출 추가", "Add expense")}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: Shared Todos */}
      {tab === "todos" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-2.5">
            {state.todos.length === 0 && (
              <EmptyHint>
                {t("아직 등록한 할 일이 없어요.", "No to-dos yet.")}
              </EmptyHint>
            )}
            {state.todos.map((todo) => {
              const assigneeLabel =
                todo.assigneeId === "both"
                  ? t("💑 함께", "💑 Together")
                  : (() => {
                      const u = state.users.find(
                        (x) => x.id === todo.assigneeId
                      );
                      return u
                        ? `${u.avatarEmoji} ${u.nickname}`
                        : t("함께", "Together");
                    })();
              return (
                <div
                  key={todo.id}
                  className="card-surface p-4 flex items-center justify-between gap-3"
                >
                  <button
                    onClick={() => toggleTodo(todo.id)}
                    className="flex items-center gap-3 text-left flex-1 min-w-0"
                  >
                    {todo.isCompleted ? (
                      <CheckSquare className="h-5 w-5 text-rosewood-500 shrink-0" />
                    ) : (
                      <Square className="h-5 w-5 text-warmgray-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "text-sm font-semibold text-warmgray-900",
                          todo.isCompleted && "line-through text-warmgray-400"
                        )}
                      >
                        {todo.title}
                      </p>
                      <p className="text-xs text-warmgray-500">
                        {t("담당", "Who")}: {assigneeLabel}
                        {todo.dueDate &&
                          t(
                            ` · 마감 ${todo.dueDate}`,
                            ` · Due ${todo.dueDate}`
                          )}
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() =>
                      confirmDelete(todo.title) && deleteTodo(todo.id)
                    }
                    aria-label={t(`${todo.title} 삭제`, `Delete ${todo.title}`)}
                    className="p-1.5 text-warmgray-400 hover:text-rosewood-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!todoTitle.trim()) return;
              addTodo({
                title: todoTitle.trim(),
                assigneeId: todoAssignee,
                dueDate: todoDueDate,
              });
              setTodoTitle("");
            }}
            className="card-surface p-5 lg:col-span-5 space-y-3.5 h-fit"
          >
            <h2 className="text-base font-bold text-warmgray-900">
              {t("함께 할 일 추가", "Add a to-do")}
            </h2>
            <div>
              <label className="text-xs font-semibold text-warmgray-600">
                {t("할 일 내용", "To-do")}
              </label>
              <input
                type="text"
                required
                value={todoTitle}
                onChange={(e) => setTodoTitle(e.target.value)}
                placeholder={t(
                  "예: 주말 장보기 목록 정리",
                  "e.g. Weekend groceries"
                )}
                className="input-field mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  {t("담당자", "Who")}
                </label>
                <select
                  value={todoAssignee}
                  onChange={(e) => setTodoAssignee(e.target.value)}
                  className="input-field mt-1"
                >
                  <option value="both">{t("💑 함께", "💑 Together")}</option>
                  {state.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.avatarEmoji} {u.nickname}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-warmgray-600">
                  {t("목표일", "Due date")}
                </label>
                <input
                  type="date"
                  value={todoDueDate}
                  onChange={(e) => setTodoDueDate(e.target.value)}
                  className="input-field mt-1"
                />
              </div>
            </div>
            <button type="submit" className="btn-primary w-full">
              <Plus className="h-4 w-4" /> {t("할 일 등록", "Add to-do")}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: Shared Notes */}
      {tab === "notes" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 h-fit">
            {sortedNotes.length === 0 && (
              <EmptyHint>
                {t("아직 공동 메모가 없어요.", "No shared notes yet.")}
              </EmptyHint>
            )}
            {sortedNotes.map((note) => {
              const author =
                state.users.find((u) => u.id === note.authorId) ?? currentUser;
              return (
                <div
                  key={note.id}
                  className={cn(
                    "card-surface p-5 flex flex-col justify-between gap-3",
                    note.pinned && "border-rosewood-200 bg-rosewood-50/30"
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-warmgray-900">
                        {note.title}
                      </h3>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => toggleNotePin(note.id)}
                          className={cn(
                            "rounded-lg p-1",
                            note.pinned
                              ? "text-rosewood-500"
                              : "text-warmgray-400 hover:text-warmgray-700"
                          )}
                          title={t("상단 고정", "Pin to top")}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() =>
                            confirmDelete(note.title) && deleteNote(note.id)
                          }
                          aria-label={t(
                            `${note.title} 삭제`,
                            `Delete ${note.title}`
                          )}
                          className="rounded-lg p-1.5 text-warmgray-400 hover:text-rosewood-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-warmgray-700">
                      {note.content}
                    </p>
                  </div>
                  <p className="text-[11px] text-warmgray-400">
                    {t("작성", "By")}: {author.avatarEmoji} {author.nickname}
                  </p>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              addNote(noteTitle, noteContent);
              setNoteTitle("");
              setNoteContent("");
            }}
            className="card-surface p-5 lg:col-span-5 space-y-3.5 h-fit"
          >
            <h2 className="text-base font-bold text-warmgray-900">
              {t("새 공동 메모 작성", "Write a shared note")}
            </h2>
            <input
              type="text"
              required
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder={t(
                "제목 (예: 장보기 목록)",
                "Title (e.g. Shopping list)"
              )}
              className="input-field"
            />
            <textarea
              rows={5}
              required
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder={t(
                "함께 기억할 내용을 자유롭게 적어보세요...",
                "Write anything you both want to remember..."
              )}
              className="input-field resize-none"
            />
            <button type="submit" className="btn-primary w-full">
              <Plus className="h-4 w-4" /> {t("메모 저장", "Save note")}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
