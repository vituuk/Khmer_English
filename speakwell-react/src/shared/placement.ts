import { LEVELS, type Content, type Level, type Word } from "./types";
import { canGap, shuffle, tooClose, type Question } from "./quiz";
import { optionText } from "./text";

type Item = Extract<Question, { kind: "sentence" }>;
export interface Placement { questions: Item[]; index: number; right: number; done: boolean; level: Level }
const PER_LEVEL = 3;

/** Three gap sentences per level, easiest first. */
export function startPlacement(content: Content, rnd = Math.random): Placement {
  const questions = LEVELS.flatMap((level) => {
    const pool = content.lessons.filter((l) => l.level === level).flatMap((l) => l.words).filter(canGap);
    return shuffle(pool, rnd).slice(0, PER_LEVEL).map((word): Item => {
      const answer = optionText(word.example);
      const wrong = shuffle(pool, rnd).filter((w: Word) => w.id !== word.id && !tooClose(w, word)).map((w) => optionText(w.example)).filter((t, i, a) => t !== answer && a.indexOf(t) === i).slice(0, 3);
      return { kind: "sentence", word, answer, options: shuffle([answer, ...wrong], rnd) };
    });
  });
  return { questions, index: 0, right: 0, done: false, level: "A1" };
}
/** Two of three right moves the learner up. The first level they miss is where they should study. */
export function answerPlacement(p: Placement, correct: boolean): Placement {
  const right = p.right + Number(correct), index = p.index + 1;
  if (index % PER_LEVEL) return { ...p, right, index };
  const at = index / PER_LEVEL - 1;
  if (right < 2) return { ...p, index, right: 0, done: true, level: LEVELS[at] };
  return { ...p, index, right: 0, done: index >= p.questions.length, level: LEVELS[Math.min(at + 1, LEVELS.length - 1)] };
}
