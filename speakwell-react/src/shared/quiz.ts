import type { Word } from "./types";
import { normalise, optionText, splitExample, targetOf } from "./text";

export type Question =
  | { kind: "meaning" | "listen"; word: Word; options: string[]; answer: string }
  | { kind: "sentence"; word: Word; options: string[]; answer: string }
  | { kind: "fill"; word: Word; answer: string }
  | { kind: "match"; words: Word[] };
export type QuestionKind = Question["kind"];

export function shuffle<T>(a: readonly T[], rnd = Math.random): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

const COMMON = new Set("to a an the of or in on for you your it is are not with that this and be do used say something someone very people person things way polite friendly time what from who have when because about after before more want ask question asks".split(" "));
const keywords = (w: Word) => new Set(normalise(w.definition).split(" ").filter((x) => x.length > 2 && !COMMON.has(x)));

/** Words with near-identical meanings make unfair wrong answers, so they never appear together. */
export function tooClose(a: Word, b: Word) {
  const ka = keywords(a);
  if ([...keywords(b)].some((k) => ka.has(k))) return true;
  const names = (w: Word) => [w.term, ...w.synonyms].map((s) => normalise(s.replace(/\(.*?\)/g, "")));
  const nb = new Set(names(b));
  return names(a).some((n) => nb.has(n));
}

function distractors(word: Word, pool: Word[], value: (w: Word) => string, rnd: () => number, samePos = false) {
  const seen = new Set([normalise(value(word))]);
  const out: string[] = [];
  const fair = shuffle(pool, rnd).filter((w) => w.id !== word.id && !tooClose(word, w));
  const ordered = samePos ? [...fair.filter((w) => w.pos === word.pos), ...fair.filter((w) => w.pos !== word.pos)] : fair;
  for (const w of ordered) {
    const v = value(w);
    if (seen.has(normalise(v))) continue;
    seen.add(normalise(v)); out.push(v);
    if (out.length === 3) break;
  }
  return out;
}

const singleTarget = (w: Word) => splitExample(w.example).filter((p) => p.target).length === 1;
/** Whole-sentence expressions ("No way!") and split contractions ("I'*m into*") do not make good gaps. */
export const canGap = (w: Word) => {
  const t = targetOf(w.example);
  return singleTarget(w) && !t.startsWith("'") && !/[.?!]$/.test(t) && t.split(" ").length <= 5;
};
const canType = (w: Word) => canGap(w) && targetOf(w.example).split(" ").length <= 3 && !/['-]/.test(targetOf(w.example));

/** Builds a quiz over `words`. `pool` supplies wrong answers and should be at least a lesson in size. */
export function buildQuiz(words: Word[], pool: Word[], length = 10, rnd = Math.random): Question[] {
  const queue = shuffle(words, rnd);
  const out: Question[] = [];
  const cycle: QuestionKind[] = ["meaning", "sentence", "listen", "fill", "match"];
  let i = 0;
  while (queue.length && out.length < length) {
    const kind = cycle[i++ % cycle.length];
    if (kind === "match") {
      const group: Word[] = [];
      for (const w of queue) if (group.length < 4 && !group.some((g) => tooClose(g, w))) group.push(w);
      if (group.length === 4) { group.forEach((g) => queue.splice(queue.indexOf(g), 1)); out.push({ kind, words: group }); }
      continue;
    }
    const word = queue.shift()!;
    if (kind === "fill" && canType(word)) { out.push({ kind, word, answer: targetOf(word.example) }); continue; }
    if (kind === "sentence" && canGap(word)) {
      const answer = optionText(word.example);
      const wrong = distractors(word, pool.filter(canGap), (w) => optionText(w.example), rnd, true);
      if (wrong.length === 3) { out.push({ kind, word, answer, options: shuffle([answer, ...wrong], rnd) }); continue; }
    }
    const k = kind === "listen" ? "listen" : "meaning";
    const value = (w: Word) => (k === "listen" ? w.term : w.definition);
    out.push({ kind: k, word, answer: value(word), options: shuffle([value(word), ...distractors(word, pool, value, rnd)], rnd) });
  }
  return out;
}
export const quizPoints = (q: Question[]) => q.reduce((n, x) => n + (x.kind === "match" ? x.words.length : 1), 0);
