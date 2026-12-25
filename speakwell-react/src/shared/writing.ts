import type { LearnerState, Word } from "./types";
import { findSlips, wordsUsed } from "./feedback";
import { normalise, plainExample } from "./text";
import { shuffle } from "./quiz";
import { isDue } from "./progress";

export type Task = { kind: "build"; word: Word; tiles: string[]; answer: string } | { kind: "dictation"; word: Word; answer: string } | { kind: "sentence"; word: Word };

/** Words the learner has marked, answered correctly or learned. Writing only ever uses these. */
export const isStudied = (s: LearnerState, id: string) => { const p = s.words[id]; return !!p && (!!p.learnedAt || p.box > 0 || p.correct > 0); };

/** One-sentence examples only, so there is a single clear order. */
const single = (e: string) => !/[.?!] /.test(plainExample(e));
const count = (e: string) => plainExample(e).split(" ").length;
const canBuild = (w: Word) => single(w.example) && count(w.example) >= 4 && count(w.example) <= 10;
const canDictate = (w: Word) => count(w.example) >= 3 && count(w.example) <= 12;

export function sentenceTiles(example: string) {
  const parts = plainExample(example).replace(/[.?!]$/, "").split(" ");
  // A capital on the first word would give its place away. No lesson sentence starts with a name.
  if (!/^I(?![a-z])/.test(parts[0])) parts[0] = parts[0][0].toLowerCase() + parts[0].slice(1);
  return parts;
}
export const sameWords = (a: string, b: string) => normalise(a) === normalise(b);

/** Up to `length` tasks: put in order, listen and type, then write your own. Words due for review come first. */
export function buildWriting(words: Word[], state: LearnerState, length = 6, rnd = Math.random): Task[] {
  const queue = shuffle(words, rnd).sort((a, b) => Number(isDue(state.words[b.id])) - Number(isDue(state.words[a.id]))).slice(0, length);
  const cycle = ["build", "dictation", "sentence"] as const;
  const tasks = queue.map((word, i): Task => {
    const kind = cycle[i % 3];
    if (kind === "build" && canBuild(word)) {
      const parts = sentenceTiles(word.example);
      let tiles = shuffle(parts, rnd);
      for (let n = 0; n < 9 && tiles.join(" ") === parts.join(" "); n++) tiles = shuffle(parts, rnd);
      return { kind, word, tiles, answer: plainExample(word.example) };
    }
    if (kind === "dictation" && canDictate(word)) return { kind, word, answer: plainExample(word.example) };
    return { kind: "sentence", word };
  });
  const order = { build: 0, dictation: 1, sentence: 2 };
  return tasks.sort((a, b) => order[a.kind] - order[b.kind]);
}

/** The target sentence word by word, marking the words the learner missed. */
export function compareText(target: string, typed: string): { text: string; ok: boolean }[] {
  const a = target.split(" "), x = a.map(normalise), y = normalise(typed).split(" ").filter(Boolean);
  const m = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) m[i][j] = x[i] === y[j] ? m[i + 1][j + 1] + 1 : Math.max(m[i + 1][j], m[i][j + 1]);
  const out: { text: string; ok: boolean }[] = [];
  for (let i = 0, j = 0; i < x.length;) {
    if (j < y.length && x[i] === y[j]) { out.push({ text: a[i++], ok: true }); j++; }
    else if (j < y.length && m[i][j + 1] >= m[i + 1][j]) j++;
    else out.push({ text: a[i++], ok: false });
  }
  return out;
}

export interface WritingCheck { used: Word[]; missing: Word[]; tips: string[] }
/** Rule-based: finds the target words, copying, punctuation and common slips. It cannot judge meaning or all grammar. */
export function checkWriting(text: string, targets: Word[], minWords: number): WritingCheck {
  const clean = text.trim();
  const used = wordsUsed(clean, targets);
  const missing = targets.filter((w) => !used.includes(w));
  const n = normalise(clean).split(" ").filter(Boolean).length;
  const tips = findSlips(clean);
  if (targets.some((w) => ` ${normalise(clean)} `.includes(` ${normalise(plainExample(w.example))} `))) tips.unshift("This is the lesson's example. Change it so it is true for you.");
  if (n < minWords) tips.push(minWords > 10 ? "Write a little more. Say who, where or why." : "Make it a full sentence. Say who, where or why.");
  if (/(^|\s)i(?=[\s'’,.!?]|$)/.test(clean)) tips.push('Write "I" with a capital letter.');
  if (/^[a-z]/.test(clean)) tips.push("Start with a capital letter.");
  if (clean && !/[.?!]["'”’)]?$/.test(clean)) tips.push("End with a full stop, question mark or exclamation mark.");
  return { used, missing, tips };
}

export const WRITING_TOPICS = [
  "What did you do today?", "Write to a friend about your week.", "Describe a person who is important to you.",
  "Tell a short story about something that went wrong.", "What are you looking forward to?", "What would you like to change in your life?",
];
