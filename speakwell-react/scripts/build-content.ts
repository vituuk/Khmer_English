/** Reads content/*.txt, checks every lesson, and writes content.json. */
import { readFileSync, writeFileSync } from "node:fs";
import { LEVELS, type Category, type Content, type Label, type Lesson, type Word } from "../src/shared/types";
import { buildQuiz, canGap } from "../src/shared/quiz";
import { normalise, splitExample } from "../src/shared/text";

const dir = new URL("../content/", import.meta.url);
const categories: Category[] = JSON.parse(readFileSync(new URL("categories.json", dir), "utf8"))
  .map(([slug, name, khmer, icon]: string[]) => ({ slug, name, khmer, icon }));
const problems: string[] = [];
const lessons: Lesson[] = [];
const LABELS = ["informal", "formal", "slang", "US", "UK"];
const list = (s: string, sep = ";") => s.split(sep).map((x) => x.trim()).filter(Boolean);
const slug = (s: string) => normalise(s).replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

for (const level of LEVELS) {
  let lesson: Lesson | undefined;
  readFileSync(new URL(`${level.toLowerCase()}.txt`, dir), "utf8").split("\n").forEach((raw, n) => {
    const line = raw.trim(), at = `${level.toLowerCase()}.txt:${n + 1}`;
    if (!line) return;
    if (line.startsWith("# ")) {
      const f = line.slice(2).split("|").map((x) => x.trim());
      if (f.length !== 6) return void problems.push(`${at} lesson line needs 6 fields`);
      if (!categories.some((c) => c.slug === f[1])) problems.push(`${at} unknown category ${f[1]}`);
      lesson = { slug: f[0], category: f[1], level, title: f[2], khmer: f[3], summary: f[4], summaryKhmer: f[5], order: lessons.length, patterns: [], questions: [], words: [] };
      lessons.push(lesson);
      return;
    }
    if (!lesson) return void problems.push(`${at} text before the first lesson`);
    if (line.startsWith("~ ")) return void lesson.patterns.push(line.slice(2));
    if (line.startsWith("? ")) return void lesson.questions.push({ text: line.slice(2), answers: { simple: "", fuller: "", natural: "" } });
    const ans = line.match(/^([123]) (.+)/);
    if (ans) { lesson.questions.at(-1)!.answers[(["simple", "fuller", "natural"] as const)[+ans[1] - 1]] = ans[2]; return; }

    const f = line.split("|").map((x) => x.trim());
    if (f.length !== 15) return void problems.push(`${at} "${f[0]}" has ${f.length} fields, expected 15`);
    const [term, ipa, pos, definition, khmer, example, a, b, col, syn, rel, labels, note, noteKhmer, exampleKhmer] = f;
    if (!/[\u1780-\u17ff]/.test(exampleKhmer)) problems.push(`${at} "${term}" needs a Khmer sentence`);
    if (!note !== !noteKhmer) problems.push(`${at} "${term}" needs its usage note in both languages`);
    if (!/^\/.+\/$/.test(ipa)) problems.push(`${at} "${term}" IPA must sit between slashes`);
    if (!/[\u1780-\u17ff]/.test(khmer)) problems.push(`${at} "${term}" has no Khmer`);
    if (/[a-z]/i.test(khmer.replace(/"[^"]*"/g, ""))) problems.push(`${at} "${term}" has Latin letters in the Khmer`);
    if (!splitExample(example).some((p) => p.target) || example.split("*").length % 2 === 0) problems.push(`${at} "${term}" example needs *markers*`);
    if (!a.startsWith("A: ") || !b.startsWith("B: ")) problems.push(`${at} "${term}" conversation needs A: and B:`);
    const labelList = list(labels, ",");
    if (labelList.some((l) => !LABELS.includes(l))) problems.push(`${at} "${term}" unknown label ${labels}`);
    const word: Word = {
      id: `${lesson.slug}--${slug(term)}`, term, ipa, pos, definition, khmer, level, example,
      conversation: [{ speaker: "A", text: a.slice(3) }, { speaker: "B", text: b.slice(3) }],
      collocations: list(col), synonyms: list(syn), related: list(rel), labels: labelList as Label[], note, noteKhmer, exampleKhmer,
    };
    lesson.words.push(word);
  });
}

const seen = new Map<string, string>();
for (const l of lessons) {
  if (l.words.length < 15 || l.words.length > 25) problems.push(`${l.slug} has ${l.words.length} words, expected 15 to 25`);
  if (!l.questions.length || l.questions.some((q) => !q.answers.simple || !q.answers.fuller || !q.answers.natural)) problems.push(`${l.slug} needs questions with three answers each`);
  for (const w of l.words) {
    const key = normalise(w.term);
    if (seen.has(key)) problems.push(`"${w.term}" appears in ${seen.get(key)} and ${l.slug}`);
    seen.set(key, l.slug);
  }
  // Every lesson must be able to produce a fair quiz.
  for (let i = 0; i < 50; i++) for (const q of buildQuiz(l.words, l.words))
    if ("options" in q && (q.options.length < 4 || new Set(q.options).size !== q.options.length)) { problems.push(`${l.slug} makes a ${q.kind} question with ${q.options.length} options for "${q.word.term}"`); i = 50; break; }
}
for (const c of categories) if (!lessons.some((l) => l.category === c.slug)) problems.push(`category ${c.slug} has no lesson`);

if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
const content: Content = { categories, lessons };
writeFileSync(new URL("../src/shared/content.json", import.meta.url), JSON.stringify(content));
const words = lessons.flatMap((l) => l.words);
console.log(`OK: ${lessons.length} lessons, ${words.length} expressions, ${words.filter((w) => w.note).length} usage notes, ${words.filter(canGap).length} gap sentences`);
