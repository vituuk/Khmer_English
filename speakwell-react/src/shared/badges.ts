import type { LearnerState } from "./types";
import { localDay, streak, wasActive } from "./progress";

export interface Badge { id: string; name: string; goal: number; now: number }
export function badges(s: LearnerState): Badge[] {
  const learned = Object.values(s.words).filter((p) => p.learnedAt).length;
  const best = longestStreak(s);
  const make = (id: string, name: string, goal: number, now: number): Badge => ({ id, name, goal, now: Math.min(now, goal) });
  return [
    make("w10", "10 words learned", 10, learned), make("w50", "50 words learned", 50, learned), make("w200", "200 words learned", 200, learned),
    make("s3", "3 days in a row", 3, best), make("s7", "7 days in a row", 7, best), make("s30", "30 days in a row", 30, best),
    make("l5", "5 lessons heard", 5, s.heard.length), make("l20", "20 lessons heard", 20, s.heard.length),
    make("k10", "10 speaking answers", 10, s.speaking.length), make("t10", "10 sentences of your own", 10, s.writings.length),
    make("c50", "50 lesson sentences written", 50, s.written.length), make("q1", "A perfect quiz", 1, s.quizzes.some((q) => q.total >= 5 && q.score === q.total) ? 1 : 0),
  ];
}
export function longestStreak(s: LearnerState) {
  const days = Object.keys(s.activity).filter((d) => wasActive(s.activity[d])).sort();
  let best = 0, run = 0, prev = "";
  for (const d of days) {
    const next = prev ? new Date(`${prev}T12:00:00`) : null;
    next?.setDate(next.getDate() + 1);
    run = next && localDay(next) === d ? run + 1 : 1;
    best = Math.max(best, run); prev = d;
  }
  return Math.max(best, streak(s.activity));
}
/** Monday to Sunday of the current week, and whether the learner studied. */
export function thisWeek(s: LearnerState, today = new Date()) {
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return { date: d, done: wasActive(s.activity[localDay(d)]), today: localDay(d) === localDay(today) }; });
}
