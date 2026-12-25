import assert from "node:assert/strict";
import { test } from "node:test";
import content from "../src/shared/content.json" with { type: "json" };
import { badges, buildTrack, cleanState, defaultListen, listeningCheck, longestStreak, makeBackup, readBackup, wordStart, applyHeard, applyPlan, applyWriting, applyWritten, buildWriting, checkWriting, compareText, isStudied, plainExample, sameWords, sentenceTiles, LEVELS, SCENES, answerPlacement, isMarked, startPlacement, applyQuiz, applyWord, basicFeedback, buildQuiz, changeWord, emptyState, streak, tooClose, wordsUsed, type Content } from "../src/shared/index";

const { lessons } = content as Content;
const words = lessons.find((l) => l.slug === "how-i-feel")!.words;
const now = new Date("2026-01-10T09:00:00Z");
const days = (iso: string | null) => (new Date(iso!).getTime() - now.getTime()) / 86_400_000;

test("a marked word counts as learned only after a correct answer", () => {
  let p = changeWord(undefined, { type: "known", value: true }, now);
  assert.equal(p.learnedAt, null);
  assert.ok(isMarked(p));
  assert.equal(days(p.due), 0);
  p = changeWord(p, { type: "review", correct: true }, now);
  assert.ok(p.learnedAt);
  assert.equal(days(p.due), 3);
});
test("intervals grow only when the word is due", () => {
  let p = changeWord(undefined, { type: "review", correct: true }, now);
  assert.equal(p.box, 1);
  p = changeWord(p, { type: "review", correct: true }, now);
  assert.equal(p.box, 1, "a second correct answer the same day must not skip ahead");
  p = changeWord(p, { type: "review", correct: true }, new Date(now.getTime() + 2 * 86_400_000));
  assert.equal(p.box, 2);
});
test("two mistakes mark a word difficult and make it due now", () => {
  let p = changeWord(undefined, { type: "review", correct: false }, now);
  assert.equal(p.difficult, false);
  p = changeWord(p, { type: "review", correct: false }, now);
  assert.equal(p.difficult, true);
  assert.equal(days(p.due), 0);
});
test("un-marking a learned word lowers the daily count", () => {
  let s = applyWord(emptyState(), words[0].id, { type: "known", value: true }, "2026-01-10");
  assert.equal(s.activity["2026-01-10"], undefined);
  s = applyWord(s, words[0].id, { type: "review", correct: true }, "2026-01-10");
  assert.equal(s.activity["2026-01-10"].words, 1);
  s = applyWord(s, words[0].id, { type: "known", value: false }, "2026-01-10");
  assert.equal(s.activity["2026-01-10"].words, 0);
});
test("the level test stops at the first level that is too hard", () => {
  const play = (upTo: number) => { const t = startPlacement(content as Content, () => 0.4); let r = t; while (!r.done) r = answerPlacement(r, LEVELS.indexOf(r.questions[r.index].word.level) <= upTo); return r.level; };
  assert.deepEqual([-1, 0, 2, 4].map(play), ["A1", "A2", "B2", "C1"]);
});
test("capital letters never give an answer away", () => {
  for (const l of lessons) for (let i = 0; i < 20; i++) for (const q of buildQuiz(l.words, l.words))
    if (q.kind === "sentence") for (const o of q.options) assert.match(o, /^(I(?![a-z])|[^A-Z])/);
});
test("every role-play belongs to a real lesson at its own level", () => {
  for (const s of SCENES) assert.equal(lessons.find((l) => l.slug === s.lesson)?.level, s.level, s.id);
});
test("streak counts back from today or yesterday", () => {
  const a = { words: 1, quizzes: 0, speaking: 0 };
  assert.equal(streak({ "2026-01-08": a, "2026-01-09": a }, new Date(2026, 0, 10)), 2);
  assert.equal(streak({ "2026-01-08": a }, new Date(2026, 0, 10)), 0);
});
test("near-synonyms never appear as wrong answers", () => {
  const by = (t: string) => words.find((w) => w.term === t)!;
  assert.ok(tooClose(by("exhausted"), by("worn out")));
  for (let i = 0; i < 200; i++) for (const q of buildQuiz(words, words))
    if (q.kind === "meaning" && q.word.term === "exhausted") assert.ok(!q.options.includes(by("worn out").definition));
});
test("quiz results update words and history", () => {
  const s = applyQuiz(emptyState(), { lesson: "how-i-feel", score: 1, total: 2, answers: [{ wordId: words[0].id, correct: true }, { wordId: words[1].id, correct: false }] }, "2026-01-10");
  assert.equal(s.words[words[1].id].wrong, 1);
  assert.equal(s.quizzes.length, 1);
});
test("feedback finds lesson words and common slips", () => {
  const f = basicFeedback("I am agree, I was really nervous before my exam but I felt relieved when it finished", words);
  assert.deepEqual(f.usedWords, ["nervous", "relieved"]);
  assert.match(f.tips[0], /I agree/);
  assert.deepEqual(wordsUsed("it gets on my nerves", words).map((w) => w.term), ["get on my nerves"]);
  const day = lessons.find((l) => l.slug === "my-day")!.words;
  assert.deepEqual(wordsUsed("My phone woke me up and I got home late", day).map((w) => w.term), ["wake up", "get home"]);
  assert.equal(basicFeedback("", words).fluency, 0);
});

test("writing uses only studied words", () => {
  const s = applyWord(emptyState(), words[0].id, { type: "known", value: true }, "2026-01-10");
  assert.ok(isStudied(s, words[0].id));
  assert.ok(!isStudied(s, words[1].id));
});
test("sentence tiles rebuild every lesson sentence and hide the first word", () => {
  for (const l of lessons) for (const task of buildWriting(l.words, emptyState(), 15)) if (task.kind === "build") {
    const parts = sentenceTiles(task.word.example);
    assert.ok(sameWords(parts.join(" "), plainExample(task.word.example)));
    assert.deepEqual([...task.tiles].sort(), [...parts].sort());
  }
});
test("a word is found when the learner changes its form or owner", () => {
  const find = (slug: string, text: string) => wordsUsed(text, lessons.find((l) => l.slug === slug)!.words).map((w) => w.term);
  assert.deepEqual(find("in-my-opinion", "She changed her mind."), ["change my mind"]);
  assert.deepEqual(find("free-time", "I'm into football."), ["be into"]);
  assert.deepEqual(find("good-advice", "He stood up for himself."), ["stand up for yourself"]);
});
test("every lesson example passes its own word check", () => {
  for (const w of lessons.flatMap((l) => l.words)) assert.equal(wordsUsed(plainExample(w.example), [w]).length, 1, w.term);
});
test("the writing check gives useful tips and accepts a good sentence", () => {
  const w = [words.find((x) => x.term === "exhausted")!];
  assert.deepEqual(checkWriting("My sister was exhausted after her exam.", w, 4).tips, []);
  assert.equal(checkWriting("i was exhausted yesterday", w, 4).tips.length, 3);
  assert.match(checkWriting(plainExample(w[0].example), w, 4).tips[0], /example/);
});
test("dictation marks only the missed words", () => {
  assert.deepEqual(compareText("I wake up at six.", "i wake at six").filter((x) => !x.ok).map((x) => x.text), ["up"]);
});
test("writing keeps the streak alive, even on days saved by an older version", () => {
  const old = { ...emptyState(), activity: { "2026-01-10": { words: 0, quizzes: 0, speaking: 0 } } };
  const s = applyWriting(old, { kind: "sentence", text: "Hi.", wordIds: [] }, "2026-01-10");
  assert.equal(s.activity["2026-01-10"].writing, 1);
  assert.equal(streak(s.activity, new Date(2026, 0, 10)), 1);
});

test("a written sentence is counted once", () => {
  let s = applyWritten(emptyState(), words[0].id, "2026-01-10");
  s = applyWritten(s, words[0].id, "2026-01-10");
  assert.deepEqual([s.written.length, s.activity["2026-01-10"].writing], [1, 1]);
});

test("a spoken lesson covers every word and leaves time to repeat", () => {
  for (const l of lessons) {
    const track = buildTrack(l.words, defaultListen);
    l.words.forEach((w, i) => {
      const mine = track.filter((s) => s.word === i);
      assert.ok(mine.some((s) => s.part === "sentence" && s.text === plainExample(w.example)));
      assert.ok(mine.find((s) => s.part === "repeat")!.pause > 1500);
      assert.equal(track[wordStart(track, i)].part, "word");
    });
    assert.ok(track.every((s) => s.text.trim()), l.slug);
  }
  assert.ok(buildTrack(words, { ...defaultListen, khmer: false }).every((s) => s.lang === "en"));
});
test("the listening check always has one right answer and two others", () => {
  for (const l of lessons) for (const q of listeningCheck(l.words, l.words)) {
    assert.equal(q.options.length, 3);
    assert.equal(q.options.filter((o) => o.id === q.word.id).length, 1);
  }
});
test("a backup comes back exactly as it was saved", () => {
  let s = applyWord(emptyState(), words[0].id, { type: "known", value: true }, "2026-01-10");
  s = applyWriting(applyHeard(s, "my-day", "2026-01-10"), { kind: "story", text: "Hello.", wordIds: [words[0].id], topic: "T" }, "2026-01-10");
  s = applyPlan(s, "2026-01-10", [words[0].id], "listen");
  assert.deepEqual(readBackup(makeBackup(s))!.state, s);
});
test("bad backups are refused and bad values are repaired", () => {
  for (const bad of ["", "hello", "[]", "{}", '{"app":"other","state":{}}']) assert.equal(readBackup(bad), null);
  const s = cleanState({ settings: { level: "Z9", rate: 99, dailyGoal: -3 }, words: { a: { box: 99, due: "never" }, b: 5 }, activity: { nonsense: {}, "2026-01-10": { words: "x" } }, writings: [{ text: "ok" }] });
  assert.equal(s.settings.level, "A1");
  assert.equal(s.words.a.box, 5);
  assert.deepEqual([Object.keys(s.words), Object.keys(s.activity), s.writings.length], [["a"], ["2026-01-10"], 0]);
});
test("the daily plan resets each day, and badges follow progress", () => {
  let s = applyPlan(emptyState(), "2026-01-10", ["a"], "listen");
  s = applyPlan(s, "2026-01-11", ["b"]);
  assert.deepEqual(s.plan, { day: "2026-01-11", words: ["b"], done: [] });
  for (const d of ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-05"]) s = applyHeard(s, null, d);
  assert.equal(longestStreak(s), 3);
  assert.ok(badges(s).find((b) => b.id === "s3")!.now === 3);
});
