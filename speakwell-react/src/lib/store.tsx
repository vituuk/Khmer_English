import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  applyQuiz, applySpeaking, applyWord, applyWriting, applyWritten, applyHeard, applyPlan, emptyState, isDue, isMarked, localDay, streak,
  type Content, type LearnerState, type Lesson, type QuizResult, type Settings, type Word, type PlanStep, type WordChange, type Writing,
} from "@/shared";
import data from "@/shared/content.json";
import { toast } from "@/components/ui/toast";
import { t } from "./i18n";
import { loadState, saveState } from "./storage";

export const content = data as unknown as Content;
const words = new Map(content.lessons.flatMap((l) => l.words).map((w) => [w.id, w]));

type Update = (change: (s: LearnerState) => LearnerState) => void;
const Ctx = createContext<{ state: LearnerState; update: Update } | null>(null);

export function LearnerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(loadState);
  const update = useCallback<Update>((change) => setState(change), []);
  useEffect(() => {
    if (!saveState(state)) toast(t("Your browser is blocking storage, so progress won't be saved."), "error");
  }, [state]);
  // Keep a second open tab in step.
  useEffect(() => {
    const sync = (e: StorageEvent) => { if (e.key?.startsWith("speakwell.guest")) setState((old) => { const next = loadState(); return JSON.stringify(next) === JSON.stringify(old) ? old : next; }); };
    addEventListener("storage", sync);
    return () => removeEventListener("storage", sync);
  }, []);
  const value = useMemo(() => ({ state, update }), [state, update]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
const useCtx = () => { const c = useContext(Ctx); if (!c) throw new Error("LearnerProvider is missing"); return c; };

export function useLearner() {
  const { state } = useCtx();
  return { content, words, state, settings: state.settings, streak: streak(state.activity) };
}
export function useActions() {
  const { update } = useCtx();
  return useMemo(() => {
    const word = (id: string, change: WordChange) => update((s) => applyWord(s, id, change, localDay()));
    return {
      word,
      favorite: (id: string, value: boolean) => word(id, { type: "flag", favorite: value }),
      difficult: (id: string, value: boolean) => word(id, { type: "flag", difficult: value }),
      /** Marks a word as known. It counts as learned after one correct answer. */
      known: (id: string, value: boolean) => word(id, { type: "known", value }),
      quiz: (r: QuizResult) => update((s) => applyQuiz(s, r, localDay())),
      speaking: (a: { lesson: string; question: string; answer: string; score: number }) => update((s) => applySpeaking(s, a, localDay())),
      write: (w: Omit<Writing, "id" | "at">) => update((s) => applyWriting(s, w, localDay())),
      /** A lesson sentence written out correctly. */
      written: (id: string) => update((s) => applyWritten(s, id, localDay())),
      heard: (slug: string | null) => update((s) => applyHeard(s, slug, localDay())),
      plan: (words: string[], step?: PlanStep) => update((s) => applyPlan(s, localDay(), words, step)),
      restore: (state: LearnerState) => update(() => state),
      removeWriting: (id: string) => update((s) => ({ ...s, writings: s.writings.filter((w) => w.id !== id) })),
      settings: (patch: Partial<Settings>) => update((s) => ({ ...s, settings: { ...s.settings, ...patch } })),
      reset: () => update((s) => ({ ...emptyState(), settings: s.settings })),
    };
  }, [update]);
}

export const learnedIn = (s: LearnerState, words: Word[]) => words.filter((w) => s.words[w.id]?.learnedAt).length;
export const isComplete = (s: LearnerState, l: Lesson) => learnedIn(s, l.words) === l.words.length;

/** Five words for today: the next unlearned ones in the learner's current lesson. Fixed once the plan starts. */
export function dailyWords(content: Content, s: LearnerState, day = localDay()): Word[] {
  if (s.plan.day === day && s.plan.words.length) { const saved = s.plan.words.flatMap((id) => words.get(id) ?? []); if (saved.length) return saved; }
  const first = currentLesson(content, s) ?? nextLesson(content, s);
  const from = first ? content.lessons.indexOf(first) : 0;
  const ordered = [...content.lessons.slice(from), ...content.lessons.slice(0, from)].flatMap((l) => l.words);
  const fresh = ordered.filter((w) => !s.words[w.id]?.learnedAt);
  const old = ordered.filter((w) => s.words[w.id]?.learnedAt).sort((a, b) => (s.words[a.id].due ?? "").localeCompare(s.words[b.id].due ?? ""));
  return [...fresh, ...old].slice(0, 5);
}
export function nextLesson(content: Content, s: LearnerState) {
  const from = content.lessons.findIndex((l) => l.level === s.settings.level);
  return [...content.lessons.slice(from), ...content.lessons.slice(0, from)].find((l) => !isComplete(s, l));
}
export function currentLesson(content: Content, s: LearnerState) {
  const last = (l: Lesson) => l.words.map((w) => s.words[w.id]).filter((p) => p && (p.learnedAt || p.box > 0)).map((p) => p.learnedAt ?? p.due ?? "").sort().at(-1) ?? "";
  return content.lessons.filter((l) => last(l) && !isComplete(s, l)).sort((a, b) => last(b).localeCompare(last(a)))[0];
}

export type WordSet = { title: string; words: Word[]; lesson?: Lesson; back: string };
/** Resolves /cards/:set and /quiz/:set. A set is a lesson or one of the learner's own lists. */
export function useWordSet(key: string): WordSet | null {
  const { content, state, words } = useLearner();
  const lesson = content.lessons.find((l) => l.slug === key);
  if (lesson) return { title: lesson.title, words: lesson.words, lesson, back: `/lessons/${key}` };
  const mine = (test: (id: string) => boolean) => Object.keys(state.words).filter(test).flatMap((id) => words.get(id) ?? []);
  switch (key) {
    case "daily": return { title: "Today's words", words: dailyWords(content, state), back: "/" };
    case "favorites": return { title: "Favourite words", words: mine((id) => state.words[id].favorite), back: "/favorites" };
    case "difficult": return { title: "Difficult words", words: mine((id) => state.words[id].difficult), back: "/review" };
    case "mistakes": return { title: "Past mistakes", words: mine((id) => state.words[id].wrong > 0), back: "/review" };
    case "review": return { title: "Due for review", words: mine((id) => isDue(state.words[id])), back: "/review" };
    case "marked": return { title: "Marked words", words: mine((id) => isMarked(state.words[id])), back: "/" };
    case "learned": return { title: "Random review", words: mine((id) => !!state.words[id].learnedAt), back: "/quiz" };
    default: return null;
  }
}
