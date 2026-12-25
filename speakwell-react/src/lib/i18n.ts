import type { Category, Language, Lesson } from "@/shared";
import { KM } from "./km";

let lang: Language = "en";
export const setLang = (l: Language) => { lang = l; };
export const getLang = () => lang;
/** English is the key, so a missing translation falls back to readable English. */
export function t(en: string, vars?: Record<string, string | number>) {
  const s = lang === "km" ? KM[en] ?? en : en;
  return vars ? s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? "")) : s;
}
export const catName = (c: Category) => (lang === "km" ? c.khmer : c.name);
export const lessonSummary = (l: Lesson) => (lang === "km" ? l.summaryKhmer : l.summary);
/** Feedback tips come from shared code in English. One of them carries lesson words inside it. */
export function tip(s: string) {
  const m = s.match(/^Try to use (a|one more) lesson expression, such as (.+)\.$/);
  return m ? t("Try to use a lesson expression, such as {words}.", { words: m[2] }) : t(s);
}
