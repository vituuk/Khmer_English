import { Check, Headphones, ListChecks, MessagesSquare, PenLine, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { localDay, PLAN_STEPS, type PlanStep, type Word } from "@/shared";
import { ListenPlayer } from "@/components/ListenPlayer";
import { PageTitle } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { dailyWords, useActions, useLearner } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Run } from "./Quiz";
import { Practice } from "./Speaking";
import { SentenceRow } from "./Writing";

export const STEP: Record<PlanStep, [name: string, icon: LucideIcon]> = {
  listen: ["Listen to 5 words", Headphones], quiz: ["Take a short quiz", ListChecks], write: ["Write 3 sentences", PenLine], speak: ["Answer 1 question aloud", MessagesSquare],
};
/** About ten minutes: listen, quiz, write, speak. One step leads straight to the next. */
export function TodayPage() {
  const { content, state, streak } = useLearner();
  const act = useActions();
  const [words] = useState<Word[]>(() => dailyWords(content, state));
  const done = state.plan.day === localDay() ? state.plan.done : [];
  const [step, setStep] = useState<PlanStep | null>(() => PLAN_STEPS.find((s) => !done.includes(s)) ?? null);
  useEffect(() => { act.plan(words.map((w) => w.id)); }, [act, words]);
  const finish = (s: PlanStep) => {
    act.plan(words.map((w) => w.id), s);
    setStep(PLAN_STEPS.find((x) => x !== s && !done.includes(x)) ?? null);
    window.scrollTo(0, 0);
  };
  const lesson = content.lessons.find((l) => l.slug === words[0].id.split("--")[0])!;
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title={t(step ? "Today's plan" : "Today's plan is done")}>{t(step ? "About ten minutes. Do one step, and the next one opens." : "Come back tomorrow for five new words.")}</PageTitle>
      <ol className="mb-8 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {PLAN_STEPS.map((s) => { const [name, Icon] = STEP[s], ok = done.includes(s); return <li key={s}><button type="button" aria-current={step === s ? "step" : undefined} onClick={() => setStep(s)} className={cn("flex h-full min-h-20 w-full flex-col items-start justify-between gap-2 rounded-xl border-2 p-3.5 text-left font-semibold transition-colors", step === s ? "border-brand bg-lotus text-lotus-ink" : ok ? "border-transparent bg-good-soft" : "border-line hover:border-brand")}>{ok ? <Check className="size-6 text-good" aria-label={t("Done")} /> : <Icon className="size-6" aria-hidden />}{t(name)}</button></li>; })}
      </ol>
      {step === "listen" && <ListenPlayer words={words} title={t("Today's five words")} simple onFinish={() => { act.heard(null); for (const w of words) act.known(w.id, true); finish("listen"); }} />}
      {step === "listen" && <Button variant="ghost" className="mt-4" onClick={() => finish("listen")}>{t("I can't listen now")}</Button>}
      {step === "quiz" && <Run data={{ title: "Today's words", words, back: "/today" }} onRestart={() => undefined} onFinish={() => finish("quiz")} />}
      {step === "write" && <WriteStep words={words.slice(0, 3)} onDone={() => finish("write")} />}
      {step === "speak" && <Practice lesson={lesson} index={new Date().getDate() % lesson.questions.length} onDone={() => finish("speak")} />}
      {!step && <section className="krama rounded-3xl bg-field p-7 text-field-ink sm:p-10"><p className="text-3xl font-extrabold leading-tight">{t(streak === 1 ? "That's {n} day in a row." : "That's {n} days in a row.", { n: Math.max(1, streak) })}</p><p className="mt-2 text-lg">{t("Want to go on? Hear the whole lesson these words come from.")}</p><div className="mt-6 flex flex-wrap gap-3"><Button asChild size="lg" variant="accent"><Link to={`/listening/${lesson.slug}`}><Headphones aria-hidden />{lesson.title}</Link></Button><Button asChild size="lg" variant="outline"><Link to="/">{t("Home")}</Link></Button></div></section>}
    </div>
  );
}
function WriteStep({ words, onDone }: { words: Word[]; onDone: () => void }) {
  const [i, setI] = useState(0);
  const next = () => (i + 1 < words.length ? setI(i + 1) : onDone());
  return (
    <section><h2 className="mb-2 text-2xl font-bold">{t("Write each sentence from memory")}</h2>
      <ol>{words.map((w, n) => <SentenceRow key={w.id} word={w} open={n === i} setOpen={(on) => { if (on) setI(n); }} next={next} last={n === words.length - 1} />)}</ol>
    </section>
  );
}
