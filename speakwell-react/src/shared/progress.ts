import type { DayActivity, LearnerState, QuizResult, Settings, WordChange, WordProgress, Writing } from "./types";

/** Days until the next review for each Leitner box. */
export const INTERVALS = [0, 1, 3, 7, 14, 30];
const DAY = 86_400_000;

export const defaultSettings: Settings = {
  name: "", level: "A1", dailyGoal: 10, theme: "light", accent: "en-GB", rate: 0.9, showKhmer: true, language: "en",
};
export const emptyState = (): LearnerState => ({ settings: { ...defaultSettings }, words: {}, quizzes: [], speaking: [], writings: [], written: [], heard: [], plan: { day: "", words: [], done: [] }, activity: {} });
export const emptyWord = (): WordProgress => ({ favorite: false, difficult: false, learnedAt: null, box: 0, due: null, correct: 0, wrong: 0 });
const emptyDay = (): DayActivity => ({ words: 0, quizzes: 0, speaking: 0, writing: 0, listening: 0 });

/** The learner's local calendar date. Never use toISOString for this. */
export function localDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Applies one change to one word. Used by both the server and the browser. */
export function changeWord(prev: WordProgress | undefined, change: WordChange, now = new Date()): WordProgress {
  const p = { ...(prev ?? emptyWord()) };
  if (change.type === "flag") {
    if (change.favorite !== undefined) p.favorite = change.favorite;
    if (change.difficult !== undefined) p.difficult = change.difficult;
    return p;
  }
  const dueIn = (box: number) => new Date(now.getTime() + INTERVALS[box] * DAY).toISOString();
  if (change.type === "known") {
    if (!change.value) return { ...p, learnedAt: null, box: 0, due: null };
    // "I know this" is a claim. The word waits in Review, and one correct answer proves it.
    if (p.learnedAt || p.box > 0) return p;
    p.box = 1;
    p.due = now.toISOString();
    return p;
  }
  if (change.correct) {
    const isDue = !p.due || new Date(p.due) <= now;
    p.correct++;
    // Cramming the same word many times in a day should not push it a month away.
    if (isDue) {
      p.box = Math.min(p.box + 1, INTERVALS.length - 1);
      p.due = dueIn(p.box);
    }
    if (p.box >= 2) p.learnedAt ??= now.toISOString();
    if (p.box >= 3) p.difficult = false;
  } else {
    p.wrong++;
    p.box = 0;
    p.due = now.toISOString();
    if (p.wrong >= 2) p.difficult = true;
  }
  return p;
}

const bump = (s: LearnerState, day: string, key: keyof DayActivity, by = 1): LearnerState["activity"] => {
  const d = s.activity[day] ?? emptyDay();
  return { ...s.activity, [day]: { ...d, [key]: Math.max(0, (d[key] ?? 0) + by) } };
};

/** Marked as known, or answered once, but not yet proved. */
export const isMarked = (p: WordProgress | undefined) => !!p && p.box > 0 && !p.learnedAt;

/** +1 when a word becomes learned, -1 when it is un-learned, otherwise 0. */
export const learnedDelta = (a: WordProgress | undefined, b: WordProgress) => Number(!!b.learnedAt) - Number(!!a?.learnedAt);

export function applyWord(s: LearnerState, id: string, change: WordChange, day: string): LearnerState {
  const next = changeWord(s.words[id], change);
  const delta = learnedDelta(s.words[id], next);
  return { ...s, words: { ...s.words, [id]: next }, activity: delta ? bump(s, day, "words", delta) : s.activity };
}
export function applyQuiz(s: LearnerState, r: QuizResult, day: string): LearnerState {
  for (const a of r.answers) s = applyWord(s, a.wordId, { type: "review", correct: a.correct }, day);
  return {
    ...s,
    quizzes: [...s.quizzes, { lesson: r.lesson, score: r.score, total: r.total, at: new Date().toISOString() }],
    activity: bump(s, day, "quizzes"),
  };
}
export function applySpeaking(s: LearnerState, a: { lesson: string; question: string; answer: string; score: number }, day: string): LearnerState {
  return { ...s, speaking: [...s.speaking, { ...a, at: new Date().toISOString() }], activity: bump(s, day, "speaking") };
}

export function applyWriting(s: LearnerState, w: Omit<Writing, "id" | "at">, day: string): LearnerState {
  const at = new Date().toISOString();
  return { ...s, writings: [...s.writings, { ...w, id: `${at}-${s.writings.length}`, at }], activity: bump(s, day, "writing") };
}
export function applyWritten(s: LearnerState, wordId: string, day: string): LearnerState {
  return s.written.includes(wordId) ? s : { ...s, written: [...s.written, wordId], activity: bump(s, day, "writing") };
}
export function applyHeard(s: LearnerState, slug: string | null, day: string): LearnerState {
  return { ...s, heard: slug && !s.heard.includes(slug) ? [...s.heard, slug] : s.heard, activity: bump(s, day, "listening") };
}
export const PLAN_STEPS = ["listen", "quiz", "write", "speak"] as const;
export type PlanStep = (typeof PLAN_STEPS)[number];
export function applyPlan(s: LearnerState, day: string, words: string[], step?: PlanStep): LearnerState {
  const plan = s.plan.day === day ? s.plan : { day, words, done: [] };
  return { ...s, plan: step && !plan.done.includes(step) ? { ...plan, done: [...plan.done, step] } : plan };
}
export const wasActive = (a: DayActivity | undefined) => !!a && a.words + a.quizzes + a.speaking + (a.writing ?? 0) + (a.listening ?? 0) > 0;
export function streak(activity: LearnerState["activity"], today = new Date()) {
  const active = (d: Date) => wasActive(activity[localDay(d)]);
  const d = new Date(today);
  if (!active(d)) d.setDate(d.getDate() - 1); // today is not over yet
  let n = 0;
  while (active(d)) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const isDue = (p: WordProgress | undefined, now = new Date()) => !!p?.due && new Date(p.due) <= now;
