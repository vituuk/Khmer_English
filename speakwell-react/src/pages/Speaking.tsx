import { Mic, Square } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { basicFeedback, overall, speakable, wordsUsed, type Feedback, type Lesson } from "@/shared";
import { Progress, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { RepeatAfterMe } from "@/components/RepeatAfterMe";
import { LessonsByLevel, PageTitle, PlayButton } from "@/components/shared";
import { canRecognise, canRecord, useMicrophone } from "@/lib/speech";
import { useActions, useLearner } from "@/lib/store";
import { t, tip } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { NotFound } from "./NotFound";

export const SpeakingHub = () => <><PageTitle title={t("Speaking practice")}>{t("Repeat full sentences, then answer a real question and get advice.")}</PageTitle><LessonsByLevel to={(l) => `/speaking/${l.slug}`} /></>;

export function Speaking() {
  const { slug } = useParams();
  const { content } = useLearner();
  const lesson = content.lessons.find((l) => l.slug === slug);
  const [n, setN] = useState(0);
  if (!lesson) return <NotFound />;
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle back={{ to: `/lessons/${slug}`, label: t("Back to lesson") }} title={lesson.title} />
      <Tabs defaultValue="repeat"><TabsList aria-label={t("Speaking")}><TabsTrigger value="repeat">{t("Repeat after me")}</TabsTrigger><TabsTrigger value="answer">{t("Answer a question")}</TabsTrigger></TabsList>
        <TabsContent value="repeat"><RepeatAfterMe words={lesson.words} /></TabsContent>
        <TabsContent value="answer">{lesson.questions.length > 1 && <Button variant="outline" className="mb-4" onClick={() => setN((n + 1) % lesson.questions.length)}>{t("Another question")}</Button>}<Practice key={`${slug}:${n}`} lesson={lesson} index={n} /></TabsContent>
      </Tabs>
    </div>
  );
}
const Meter = ({ name, value }: { name: string; value: number }) => <div><div className="mb-1.5 flex justify-between font-semibold"><span>{name}</span><span className="tabular-nums">{value}</span></div><Progress value={value} label={name} /></div>;

/** `onDone` is for the daily plan: it adds a finish button and hides links to other pages. */
export function Practice({ lesson, index, onDone }: { lesson: Lesson; index: number; onDone?: () => void }) {
  const { settings } = useLearner();
  const act = useActions();
  const q = lesson.questions[index];
  const mic = useMicrophone(settings.accent, { record: true });
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  useEffect(() => { if (mic.text) setAnswer(mic.text); }, [mic.text]);
  const used = new Set(wordsUsed(answer, lesson.words).map((w) => w.id));
  const voice = canRecognise() || canRecord();

  const check = () => {
    mic.stop();
    const text = answer.trim();
    const f = basicFeedback(text, lesson.words, mic.seconds > 3 ? mic.seconds : undefined);
    setFeedback(f);
    act.speaking({ lesson: lesson.slug, question: q.text, answer: text, score: overall(f) });
    // Using a word in your own sentence proves it as well as a quiz does.
    for (const w of wordsUsed(text, lesson.words)) act.word(w.id, { type: "review", correct: true });
  };
  return (
    <>
      <div className="krama rounded-3xl bg-field p-6 text-field-ink sm:p-9">
        <div className="flex items-start gap-3"><h2 className="bubble-a flex-1 bg-white px-6 py-5 text-2xl font-bold leading-snug text-[#2a1521] sm:text-[28px]">{q.text}</h2><PlayButton id="question" text={q.text} label={t("Listen to the question")} variant="accent" /></div>
        <div className="mt-8 flex flex-col items-center gap-3 text-center">
          {voice && <button type="button" onClick={mic.active ? mic.stop : () => { setFeedback(null); setAnswer(""); mic.start(); }} aria-label={t(mic.active ? "Stop recording" : "Record your answer")} className={cn("grid size-24 place-items-center rounded-full transition-colors", mic.active ? "recording bg-[#b3340c] text-white" : "bg-saffron text-saffron-ink hover:bg-saffron/85")}>{mic.active ? <Square className="size-9 fill-current" aria-hidden /> : <Mic className="size-10" aria-hidden />}</button>}
          <p aria-live="polite" className="min-h-7 text-lg">{t(mic.error || (mic.active ? "Listening. Press to stop." : voice ? "Press and speak. Your own words are better than a perfect script." : "Say your answer aloud, then type what you said."))}</p>
          {mic.audioUrl && <audio controls src={mic.audioUrl} aria-label={t("Your recording")} className="w-full max-w-md" />}
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div>
          <label htmlFor="answer" className="mb-1.5 block font-semibold">{t("Your answer")}</label>
          <Textarea id="answer" value={answer} maxLength={3000} readOnly={mic.active} onChange={(e) => { setAnswer(e.target.value); setFeedback(null); }} placeholder={t("Your words appear here. You can also type or fix them.")} className="text-lg" />
          <Button className="mt-3" size="lg" disabled={!answer.trim() || mic.active || !!feedback} onClick={check}>{t("Get feedback")}</Button>
        </div>
        <section aria-labelledby="try"><h3 id="try" className="mb-2 font-semibold">{t("Try to use")}</h3><ul className="flex flex-wrap gap-2">{lesson.words.map((w) => <li key={w.id} className={cn("bubble-a px-3 py-1.5 text-[15px]", used.has(w.id) ? "bg-good-soft font-semibold text-good" : "bg-soft")}>{speakable(w.term)}{used.has(w.id) && <span className="sr-only"> ({t("used")})</span>}</li>)}</ul></section>
      </div>

      {feedback && (
        <section aria-labelledby="fb" className="mt-8 rounded-2xl border-2 border-brand p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="fb" className="text-2xl font-bold">{t("Your feedback")}</h2></div>
          <div className="mt-5 grid gap-5 sm:grid-cols-3"><Meter name={t("Vocabulary")} value={feedback.vocabulary} /><Meter name={t("Fluency")} value={feedback.fluency} /><Meter name={t("Sentence structure")} value={feedback.structure} /></div>
          {feedback.usedWords.length > 0 && <p className="mt-5">{t("Lesson words you used:")} <b>{feedback.usedWords.join(", ")}</b></p>}
          <ul className="mt-4 list-disc space-y-1.5 pl-5 text-lg">{feedback.tips.map((x) => <li key={x}>{tip(x)}</li>)}</ul>
          <p className="mt-5 text-[15px] text-muted">{t("A quick automatic check. It counts words and spots common mistakes, but it can't judge meaning or accent.")}</p>
        </section>
      )}

      <section aria-labelledby="samples" className="mt-10">
        <h2 id="samples" className="text-2xl font-bold">{t("Sample answers")}</h2>
        <p className="mb-4 text-muted">{t("Try your own answer first. Borrow ideas, not whole sentences.")}</p>
        <Tabs defaultValue="hidden">
          <TabsList aria-label={t("Sample answer level")}><TabsTrigger value="hidden">{t("Hidden")}</TabsTrigger><TabsTrigger value="simple">{t("Simple")}</TabsTrigger><TabsTrigger value="fuller">{t("Fuller")}</TabsTrigger><TabsTrigger value="natural">{t("Natural")}</TabsTrigger></TabsList>
          <TabsContent value="hidden"><p className="text-muted">{t("Choose a level to see an answer.")}</p></TabsContent>
          {(["simple", "fuller", "natural"] as const).map((k) => <TabsContent key={k} value={k}><div className="flex items-start gap-2"><p className="bubble-b flex-1 bg-saffron px-5 py-4 text-xl leading-snug text-saffron-ink">{q.answers[k]}</p><PlayButton id={`s:${k}`} text={q.answers[k]} label={t("Listen to this answer")} /></div></TabsContent>)}
        </Tabs>
      </section>
      <div className="mt-10 flex flex-wrap items-center gap-3">{onDone ? <><Button size="lg" disabled={!feedback} onClick={onDone}>{t("Finish today's plan")}</Button>{!feedback && <Button variant="ghost" onClick={onDone}>{t("I can't speak now")}</Button>}</> : <Button asChild variant="outline"><Link to={`/quiz/${lesson.slug}`}>{t("Take the lesson quiz")}</Link></Button>}</div>
    </>
  );
}
