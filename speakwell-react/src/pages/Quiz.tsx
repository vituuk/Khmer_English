import { Check, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { buildQuiz, normalise, plainExample, shuffle, speakable, splitExample, type Question, type Word } from "@/shared";
import { Input, Progress } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { Conversation, Empty, Khmer, LessonsByLevel, PageTitle, PlayButton, WordRow } from "@/components/shared";
import { useActions, useLearner, useWordSet, type WordSet } from "@/lib/store";
import { t } from "@/lib/i18n";
import { cn, percent } from "@/lib/utils";
import { NotFound } from "./NotFound";

type Answer = { wordId: string; correct: boolean };

export function QuizHub() {
  const { state } = useLearner();
  const learned = Object.values(state.words).filter((p) => p.learnedAt).length;
  return (
    <>
      <PageTitle title={t("Quiz")} action={learned > 0 && <Button asChild variant="accent"><Link to="/quiz/learned">{t("Random review")}</Link></Button>}>{t("Meanings, missing words, matching and listening, mixed together.")}</PageTitle>
      <LessonsByLevel to={(l) => `/quiz/${l.slug}`} />
    </>
  );
}
export function Quiz() {
  const { set = "" } = useParams();
  const data = useWordSet(set);
  const [round, setRound] = useState(0);
  if (!data) return <NotFound />;
  return <Run key={`${set}:${round}`} data={data} onRestart={() => setRound(round + 1)} />;
}
/** `onFinish` is for a quiz inside another page: no title, and the next step replaces the score page. */
export function Run({ data, onRestart, onFinish }: { data: WordSet; onRestart: () => void; onFinish?: () => void }) {
  const { content } = useLearner();
  const act = useActions();
  const [questions] = useState<Question[]>(() => {
    const levels = new Set(data.words.map((w) => w.level));
    return buildQuiz(data.words, data.lesson ? data.words : content.lessons.filter((l) => levels.has(l.level)).flatMap((l) => l.words));
  });
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [done, setDone] = useState(false);
  const back = { to: data.back, label: t("Leave quiz") };
  if (!questions.length) return <><PageTitle back={{ ...back, label: t("Back") }} title={t(data.title)} /><Empty title={t("Nothing to quiz yet")} action={<Button asChild><Link to="/quiz">{t("Choose a lesson")}</Link></Button>}>{t("Learn a few words first, then come back.")}</Empty></>;
  if (done) return <Result data={data} answers={answers} onRestart={onRestart} />;
  const next = () => {
    if (i + 1 < questions.length) return setI(i + 1);
    act.quiz({ lesson: data.lesson?.slug ?? null, score: answers.filter((a) => a.correct).length, total: answers.length, answers });
    if (onFinish) onFinish(); else setDone(true);
  };
  const q = questions[i];
  const props = { onAnswer: (a: Answer[]) => setAnswers([...answers, ...a]), onNext: next, last: i + 1 === questions.length && !onFinish };
  return (
    <div className="mx-auto max-w-3xl">
      {!onFinish && <PageTitle back={back} title={t(data.title)} />}
      <div className="mb-8 flex items-center gap-4"><Progress value={(i / questions.length) * 100} label={t("Quiz progress")} /><span className="shrink-0 tabular-nums text-muted">{t("{n} of {total}", { n: i + 1, total: questions.length })}</span></div>
      {q.kind === "match" ? <Match key={i} words={q.words} {...props} /> : q.kind === "fill" ? <Fill key={i} q={q} {...props} /> : <Choice key={i} q={q} {...props} />}
    </div>
  );
}
type StepProps = { onAnswer: (a: Answer[]) => void; onNext: () => void; last: boolean };

/** Feedback with the full meaning, shown after every answer. */
function After({ word, correct, onNext, last }: { word: Word; correct: boolean; onNext: () => void; last: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className={cn("mt-6 rounded-2xl p-5 sm:p-6", correct ? "bg-good-soft" : "bg-bad-soft")}>
      <p role="status" className={cn("flex items-center gap-2 text-xl font-bold", correct ? "text-good" : "text-bad")}>{correct ? <Check aria-hidden /> : <X aria-hidden />}{t(correct ? "Correct" : "Not quite")}</p>
      <p className="mt-2 text-lg"><b>{word.term}</b>: {word.definition}. <Khmer>{word.khmer}</Khmer></p>
      <p className="mt-1">{plainExample(word.example)} <Khmer className="text-muted">{word.exampleKhmer}</Khmer></p>
      <div className="mt-4 flex gap-2"><Button ref={ref} onClick={onNext}>{t(last ? "See my score" : "Next question")}</Button><PlayButton id={`q:${word.id}`} text={plainExample(word.example)} label={t("Listen to the example")} variant="ghost" /></div>
    </div>
  );
}
const Gap = ({ word, filled }: { word: Word; filled?: boolean }) => (
  <p className="bubble-a inline-block bg-lotus px-6 py-4 text-2xl leading-relaxed text-lotus-ink">{splitExample(word.example).map((p, i) => p.target ? <span key={i} className="mx-0.5 inline-block min-w-24 border-b-[3px] border-current text-center font-bold">{filled ? p.text : <><span className="sr-only">{t("blank")}</span>&nbsp;</>}</span> : <span key={i}>{p.text}</span>)}</p>
);
function Choice({ q, onAnswer, onNext, last }: { q: Extract<Question, { options: string[] }> } & StepProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const title = { meaning: t('What does "{word}" mean?', { word: q.word.term }), sentence: t("Which words complete the sentence?"), listen: t("Listen. What did you hear?") }[q.kind];
  const pick = (o: string) => { if (picked) return; setPicked(o); onAnswer([{ wordId: q.word.id, correct: o === q.answer }]); };
  return (
    <section>
      <h2 className="mb-5 text-[28px] font-bold leading-tight">{title}</h2>
      {q.kind === "sentence" && <div className="mb-6"><Gap word={q.word} filled={!!picked} /><p className="mt-3 text-muted">{t("Meaning:")} {q.word.definition}</p></div>}
      {q.kind === "listen" && <div className="mb-6 flex gap-2"><PlayButton id="listen" text={speakable(q.word.term)} label={t("Play")} variant="accent" showLabel /><PlayButton id="listen" slow text={speakable(q.word.term)} label={t("Play slowly")} variant="outline" showLabel /></div>}
      <div className={cn("grid gap-3", q.kind !== "meaning" && "sm:grid-cols-2")}>
        {q.options.map((o) => {
          const right = picked && o === q.answer, wrong = picked === o && o !== q.answer;
          return <button key={o} type="button" aria-disabled={!!picked} onClick={() => pick(o)} className={cn("flex min-h-14 items-center gap-3 rounded-xl border-2 border-line bg-surface px-5 py-3 text-left text-lg transition-colors", !picked && "hover:border-brand", right && "border-good bg-good-soft font-semibold", wrong && "border-bad bg-bad-soft")}><span className="flex-1">{o}</span>{right && <Check aria-label={t("Correct answer")} className="text-good" />}{wrong && <X aria-label={t("Your answer")} className="text-bad" />}</button>;
        })}
      </div>
      {picked && <After word={q.word} correct={picked === q.answer} onNext={onNext} last={last} />}
    </section>
  );
}
function Fill({ q, onAnswer, onNext, last }: { q: Extract<Question, { kind: "fill" }> } & StepProps) {
  const [value, setValue] = useState("");
  const [result, setResult] = useState<boolean | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim() || result !== null) return;
    const ok = normalise(value) === normalise(q.answer);
    setResult(ok); onAnswer([{ wordId: q.word.id, correct: ok }]);
  };
  const n = q.answer.split(" ").length;
  return (
    <section>
      <h2 className="mb-5 text-[28px] font-bold leading-tight">{t(n === 1 ? "Type the missing word" : "Type the missing words")}</h2>
      <Gap word={q.word} filled={result !== null} />
      <p className="mt-3 text-muted">{t("Meaning:")} {q.word.definition}. {t(n === 1 ? 'One word. The first letter is "{letter}".' : '{n} words. The first letter is "{letter}".', { n, letter: q.answer[0] })}</p>
      <form onSubmit={submit} className="mt-5 flex max-w-md gap-2.5"><Input id="fill" aria-label={t("Your answer")} value={value} onChange={(e) => setValue(e.target.value)} readOnly={result !== null} autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus className="text-lg" />{result === null && <Button type="submit" disabled={!value.trim()}>{t("Check")}</Button>}</form>
      {result !== null && <After word={q.word} correct={result} onNext={onNext} last={last} />}
    </section>
  );
}
function Match({ words, onAnswer, onNext, last }: { words: Word[] } & StepProps) {
  const defs = useMemo(() => shuffle(words), [words]);
  const [sel, setSel] = useState<string | null>(null);
  const [pairs, setPairs] = useState<string[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string | null>(null);
  const all = pairs.length === words.length;
  const choose = (id: string) => {
    if (!sel || pairs.includes(id)) return;
    if (id !== sel) { setWrong(id); if (!missed.includes(sel)) setMissed([...missed, sel]); return; }
    const p = [...pairs, id];
    setPairs(p); setSel(null); setWrong(null);
    if (p.length === words.length) onAnswer(words.map((w) => ({ wordId: w.id, correct: !missed.includes(w.id) })));
  };
  const box = "min-h-14 w-full rounded-xl border-2 border-line bg-surface px-4 py-3 text-left transition-colors";
  return (
    <section>
      <h2 className="mb-1 text-[28px] font-bold leading-tight">{t("Match the words and meanings")}</h2>
      <p className="mb-5 text-muted" role="status">{all ? t("All matched, {n} on the first try.", { n: words.length - missed.length }) : t(wrong ? "Not that one. Try another meaning." : sel ? "Now choose its meaning." : "Choose a word first.")}</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-3">{words.map((w) => <button key={w.id} type="button" disabled={pairs.includes(w.id)} aria-pressed={sel === w.id} onClick={() => { setSel(w.id); setWrong(null); }} className={cn(box, "text-lg font-bold", sel === w.id ? "border-brand bg-lotus text-lotus-ink" : "hover:border-brand", pairs.includes(w.id) && "border-good bg-good-soft")}>{w.term}</button>)}</div>
        <div className="space-y-3">{defs.map((w) => <button key={w.id} type="button" disabled={pairs.includes(w.id)} onClick={() => choose(w.id)} className={cn(box, "hover:border-brand", wrong === w.id && "border-bad bg-bad-soft", pairs.includes(w.id) && "border-good bg-good-soft")}>{w.definition}</button>)}</div>
      </div>
      {all && <Button className="mt-6" onClick={onNext}>{t(last ? "See my score" : "Next question")}</Button>}
    </section>
  );
}
function Result({ data, answers, onRestart }: { data: WordSet; answers: Answer[]; onRestart: () => void }) {
  const { words } = useLearner();
  const score = answers.filter((a) => a.correct).length;
  const pct = percent(score, answers.length);
  const missed = answers.filter((a) => !a.correct).flatMap((a) => words.get(a.wordId) ?? []);
  const reply = pct === 100 ? "Perfect. Now use one of these words in a real conversation today." : pct >= 80 ? "Strong work. You're ready to use these out loud." : pct >= 50 ? "Good base. Go over the words below, then try again." : "These words are still new. Read the lesson once more, then try again.";
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle back={{ to: data.back, label: t("Back") }} title={t("{n} out of {total}", { n: score, total: answers.length })}>{t(data.title)}</PageTitle>
      <Conversation large lines={[{ speaker: "A", text: t("How did it go?") }, { speaker: "B", text: `${pct}%. ${t(reply)}` }]} />
      <div className="my-8 flex flex-wrap gap-2.5"><Button onClick={onRestart}>{t("Try again")}</Button>{data.lesson && <Button asChild variant="outline"><Link to={`/speaking/${data.lesson.slug}`}>{t("Practise speaking")}</Link></Button>}<Button asChild variant="outline"><Link to={`/writing/${data.lesson?.slug ?? "learned"}`}>{t("Practise writing")}</Link></Button></div>
      {missed.length > 0 && <section><h2 className="text-2xl font-bold">{t(missed.length === 1 ? "{n} word to review" : "{n} words to review", { n: missed.length })}</h2><p className="text-muted">{t("These are now in your review list.")}</p><ul>{missed.map((w) => <WordRow key={w.id} word={w} />)}</ul></section>}
    </div>
  );
}
