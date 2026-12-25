import { useState } from "react";
import { Link } from "react-router-dom";
import { answerPlacement, splitExample, startPlacement, type Placement } from "@/shared";
import { Progress } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { LEVEL_ABOUT, LEVEL_NAMES, PageTitle } from "@/components/shared";
import { t } from "@/lib/i18n";
import { nextLesson, useActions, useLearner } from "@/lib/store";

export function LevelTest() {
  const { content, state } = useLearner();
  const act = useActions();
  const [test, setTest] = useState<Placement | null>(null);
  if (!test) return (
    <div className="max-w-2xl">
      <PageTitle title={t("Find your level")}>{t("Up to 15 questions, from easy to hard. The test stops when it finds your level.")}</PageTitle>
      <p className="mb-6 text-lg">{t("If you don't know an answer, say so. Guessing puts you in lessons that are too hard.")}</p>
      <Button size="lg" onClick={() => setTest(startPlacement(content))}>{t("Start the test")}</Button>
    </div>
  );
  if (test.done) {
    const start = nextLesson(content, { ...state, settings: { ...state.settings, level: test.level } });
    return (
      <div className="max-w-2xl">
        <PageTitle title={`${t("Your level:")} ${test.level} ${t(LEVEL_NAMES[test.level])}`}>{t(LEVEL_ABOUT[test.level])}</PageTitle>
        <p className="mb-6 text-lg">{t("This is a quick guide, not an exam. You can change your level any time in Settings.")}</p>
        <div className="flex flex-wrap gap-2.5">{start && <Button asChild size="lg"><Link to={`/lessons/${start.slug}`}>{t("Start learning")}</Link></Button>}<Button size="lg" variant="outline" onClick={() => setTest(startPlacement(content))}>{t("Try again")}</Button></div>
      </div>
    );
  }
  const q = test.questions[test.index];
  const answer = (correct: boolean) => { const n = answerPlacement(test, correct); if (n.done) act.settings({ level: n.level }); setTest(n); };
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t("Find your level")} />
      <div className="mb-8 flex items-center gap-4"><Progress value={(test.index / test.questions.length) * 100} label={t("Progress")} /><span className="shrink-0 text-muted">{t("Question {n}", { n: test.index + 1 })}</span></div>
      <h2 className="mb-5 text-[28px] font-bold leading-tight">{t("Which words complete the sentence?")}</h2>
      <p className="bubble-a inline-block bg-lotus px-6 py-4 text-2xl leading-relaxed text-lotus-ink">{splitExample(q.word.example).map((p, i) => <span key={i} className={p.target ? "mx-1 inline-block w-24 border-b-[3px] border-current" : undefined}>{p.target ? <><span className="sr-only">{t("blank")}</span>{"\u00a0"}</> : p.text}</span>)}</p>
      <p className="mb-6 mt-3 text-muted">{t("Meaning:")} {q.word.definition}</p>
      <div key={test.index} className="grid gap-3 sm:grid-cols-2">{q.options.map((o) => <button key={o} type="button" onClick={() => answer(o === q.answer)} className="min-h-14 rounded-xl border-2 border-line bg-surface px-5 py-3 text-left text-lg transition-colors hover:border-brand">{o}</button>)}</div>
      <Button variant="ghost" className="mt-4" onClick={() => answer(false)}>{t("I don't know")}</Button>
    </div>
  );
}
