import type { Lesson, Word } from "./types";
import { plainExample, speakable } from "./text";
import { shuffle, tooClose } from "./quiz";

export interface ListenOptions { meaning: boolean; khmer: boolean; conversation: boolean; repeat: boolean }
export const defaultListen: ListenOptions = { meaning: true, khmer: true, conversation: true, repeat: true };
export type Part = "word" | "meaning" | "khmer" | "sentence" | "conversation" | "repeat" | "recap";
/** One thing to say. `slow` lowers the speed, `voice` picks speaker A or B, `pause` is silence afterwards in ms. */
export interface Segment { word: number; part: Part; text: string; lang: "en" | "km"; slow?: boolean; voice?: 0 | 1; pause: number }

/** Time for the learner to say something back, by length. */
export const repeatGap = (text: string) => 1200 + text.split(" ").length * 420;

/** A spoken lesson that makes sense with your eyes closed: word, meaning, sentence, conversation, your turn, then a recap. */
export function buildTrack(words: Word[], o: ListenOptions): Segment[] {
  const out: Segment[] = [];
  words.forEach((w, word) => {
    const term = speakable(w.term), sentence = plainExample(w.example);
    const add = (part: Part, text: string, pause: number, extra: Partial<Segment> = {}) => out.push({ word, part, text, lang: "en", pause, ...extra });
    add("word", term, 700);
    add("word", term, 800, { slow: true });
    if (o.meaning) add("meaning", w.definition.replace(/\s*\(.*?\)/g, ""), 700);
    if (o.khmer) add("khmer", w.khmer.replace(/\(.*?\)/g, "").trim(), 700, { lang: "km" });
    add("sentence", sentence, 700);
    if (o.khmer) add("khmer", w.exampleKhmer, 700, { lang: "km" });
    if (o.conversation) w.conversation.forEach((l, i) => add("conversation", l.text, i ? 900 : 450, { voice: l.speaker === "A" ? 0 : 1 }));
    if (o.repeat) add("repeat", sentence, repeatGap(sentence), { slow: true });
    else add("sentence", sentence, 900);
  });
  if (words.length > 1) words.forEach((w, word) => out.push({ word, part: "recap", text: speakable(w.term), lang: "en", pause: 900 }));
  return out;
}
export const wordStart = (track: Segment[], word: number) => Math.max(0, track.findIndex((s) => s.word === word));
/** A rough length in minutes, for the learner's planning. */
export const trackMinutes = (track: Segment[], rate: number) =>
  Math.max(1, Math.round(track.reduce((ms, s) => ms + s.pause + 350 + (s.text.length * 68) / (rate * (s.slow ? 0.7 : 1)), 0) / 60_000));

export interface ListenQuestion { word: Word; options: Word[] }
/** Hear a sentence, choose what it means. */
export function listeningCheck(words: Word[], pool: Word[], length = 6, rnd = Math.random): ListenQuestion[] {
  return shuffle(words, rnd).slice(0, length).map((word) => {
    const wrong = shuffle(pool, rnd).filter((w) => w.id !== word.id && !tooClose(w, word)).slice(0, 2);
    return { word, options: shuffle([word, ...wrong], rnd) };
  });
}
export const nextUnheard = (lessons: Lesson[], heard: string[]) => Math.max(0, lessons.findIndex((l) => !heard.includes(l.slug)));
