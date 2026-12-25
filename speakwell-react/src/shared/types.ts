export const LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export type Level = (typeof LEVELS)[number];
export type Label = "informal" | "formal" | "slang" | "US" | "UK";

export interface Category { slug: string; name: string; khmer: string; icon: string }
export interface Line { speaker: "A" | "B"; text: string }
export interface Word {
  id: string; term: string; ipa: string; pos: string; definition: string; khmer: string;
  level: Level;
  /** Example sentence. The target words sit between asterisks. */
  example: string;
  conversation: Line[];
  collocations: string[]; synonyms: string[]; related: string[]; labels: Label[];
  note: string;
  noteKhmer: string;
  exampleKhmer: string;
}
export interface SpeakingQuestion { text: string; answers: { simple: string; fuller: string; natural: string } }
export interface Lesson {
  slug: string; category: string; level: Level; title: string; khmer: string; summary: string; summaryKhmer: string; order: number;
  patterns: string[]; questions: SpeakingQuestion[]; words: Word[];
}
export interface Content { categories: Category[]; lessons: Lesson[] }

export interface WordProgress {
  favorite: boolean; difficult: boolean; learnedAt: string | null;
  box: number; due: string | null; correct: number; wrong: number;
}
export type Language = "en" | "km";
export interface Settings {
  name: string; level: Level; dailyGoal: number; theme: "light" | "dark" | "system";
  accent: "en-GB" | "en-US"; rate: number; showKhmer: boolean; language: Language;
}
export interface QuizAttempt { lesson: string | null; score: number; total: number; at: string }
export interface SpeakingAttempt { lesson: string; question: string; answer: string; score: number; at: string }
export interface DayActivity { words: number; quizzes: number; speaking: number; /** Missing on days saved before writing was added. */ writing?: number; listening?: number }
export interface Writing { id: string; kind: "sentence" | "story"; text: string; wordIds: string[]; topic?: string; at: string }
export interface LearnerState {
  settings: Settings;
  words: Record<string, WordProgress>;
  quizzes: QuizAttempt[];
  speaking: SpeakingAttempt[];
  /** Everything the learner wrote and chose to keep, oldest first. */
  writings: Writing[];
  /** Ids of lesson sentences the learner has written out correctly. */
  written: string[];
  /** Slugs of lessons the learner has listened to from start to finish. */
  heard: string[];
  /** Today's plan. The words are fixed when the day starts. */
  plan: { day: string; words: string[]; done: string[] };
  /** Keyed by the learner's local date, YYYY-MM-DD. */
  activity: Record<string, DayActivity>;
}

export type WordChange =
  | { type: "flag"; favorite?: boolean; difficult?: boolean }
  | { type: "known"; value: boolean }
  | { type: "review"; correct: boolean };
export interface QuizResult { lesson: string | null; score: number; total: number; answers: { wordId: string; correct: boolean }[] }

export interface Feedback {
  vocabulary: number; fluency: number; structure: number;
  usedWords: string[]; tips: string[];
}

export interface Scene {
  id: string; level: Level; lesson: string; title: string; khmer: string; setting: string; settingKhmer: string;
  /** Who the partner plays, and what the learner is trying to do. */
  partner: string; goal: string; goalKhmer: string;
  /** Lines that work whatever the learner says. */
  lines: string[]; hints: string[]; closing: string;
}
export interface Turn { who: "partner" | "learner"; text: string }
