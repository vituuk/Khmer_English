import { LEVELS, type LearnerState, type WordProgress } from "./types";
import { defaultSettings, emptyState } from "./progress";

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown, max = 3000) => (typeof v === "string" ? v.slice(0, max) : "");
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const date = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : null);
const list = (v: unknown) => (Array.isArray(v) ? v.filter(isObject) : []);
const texts = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string"))] : []);
const oneOf = <T>(v: unknown, options: readonly T[], fallback: T) => (options.includes(v as T) ? (v as T) : fallback);

/** Turns anything into a safe state: saved data from older versions, or a file the learner picked. */
export function cleanState(v: unknown): LearnerState {
  const o = isObject(v) ? v : {}, s = isObject(o.settings) ? o.settings : {}, d = defaultSettings, base = emptyState();
  const entries = (x: unknown) => (isObject(x) ? Object.entries(x).filter((e): e is [string, Record<string, unknown>] => isObject(e[1])) : []);
  const plan = isObject(o.plan) ? o.plan : {};
  return {
    ...base,
    settings: {
      name: text(s.name, 60), level: oneOf(s.level, LEVELS, d.level), dailyGoal: Math.min(50, count(s.dailyGoal) || d.dailyGoal),
      theme: oneOf(s.theme, ["light", "dark", "system"] as const, d.theme), accent: oneOf(s.accent, ["en-GB", "en-US"] as const, d.accent),
      rate: typeof s.rate === "number" && s.rate >= 0.5 && s.rate <= 1.5 ? s.rate : d.rate,
      showKhmer: typeof s.showKhmer === "boolean" ? s.showKhmer : d.showKhmer, language: oneOf(s.language, ["en", "km"] as const, d.language),
    },
    words: Object.fromEntries(entries(o.words).map(([id, p]): [string, WordProgress] => [id, {
      favorite: p.favorite === true, difficult: p.difficult === true, learnedAt: date(p.learnedAt), box: Math.min(5, count(p.box)), due: date(p.due), correct: count(p.correct), wrong: count(p.wrong),
    }])),
    quizzes: list(o.quizzes).flatMap((q) => (count(q.total) && date(q.at) ? [{ lesson: typeof q.lesson === "string" ? q.lesson : null, score: Math.min(count(q.score), count(q.total)), total: count(q.total), at: date(q.at)! }] : [])),
    speaking: list(o.speaking).flatMap((q) => (date(q.at) ? [{ lesson: text(q.lesson, 80), question: text(q.question, 300), answer: text(q.answer), score: Math.min(100, count(q.score)), at: date(q.at)! }] : [])),
    writings: list(o.writings).flatMap((w, i) => (text(w.text) && date(w.at) ? [{ id: text(w.id, 80) || `${date(w.at)}-${i}`, kind: oneOf(w.kind, ["sentence", "story"] as const, "sentence"), text: text(w.text), wordIds: texts(w.wordIds), ...(typeof w.topic === "string" ? { topic: text(w.topic, 200) } : {}), at: date(w.at)! }] : [])),
    written: texts(o.written), heard: texts(o.heard),
    plan: { day: text(plan.day, 10), words: texts(plan.words).slice(0, 5), done: texts(plan.done) },
    activity: Object.fromEntries(entries(o.activity).filter(([k]) => /^\d{4}-\d{2}-\d{2}$/.test(k)).map(([k, a]) => [k, { words: count(a.words), quizzes: count(a.quizzes), speaking: count(a.speaking), writing: count(a.writing), listening: count(a.listening) }])),
  };
}
export const makeBackup = (state: LearnerState) => JSON.stringify({ app: "speakwell", version: 1, savedAt: new Date().toISOString(), state });
/** Returns null when the text is not a SpeakWell backup. */
export function readBackup(raw: string): { state: LearnerState; savedAt: string | null } | null {
  try {
    const v: unknown = JSON.parse(raw);
    return isObject(v) && v.app === "speakwell" && isObject(v.state) ? { state: cleanState(v.state), savedAt: date(v.savedAt) } : null;
  } catch { return null; }
}
