import { Check, Headphones, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { LEVELS, listeningCheck, nextUnheard, plainExample, type Lesson, type Level, type Word } from "@/shared";
import { ListenPlayer } from "@/components/ListenPlayer";
import { Khmer, LEVEL_NAMES, PageTitle, PlayButton } from "@/components/shared";
import { Progress, Select } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { currentLesson, nextLesson, useActions, useLearner } from "@/lib/store";
import { cn } from "@/lib/utils";

/** Everything happens on this page: choose, listen, check, go on to the next lesson. */
export function ListeningPage() {
  const { set } = useParams();
  return <Page key={set ?? ""} set={set} />;
}
function Page({ set }: { set?: string }) {
  const { state, content, words } = useLearner();
  const act = useActions();
  // "lesson:slug" plays one lesson; "level:A1" goes on by itself; the others are the learner's own lists.
  const [choice, setChoice] = useState(() => `lesson:${(content.lessons.find((l) => l.slug === set) ?? currentLesson(content, state) ?? nextLesson(content, state) ?? content.lessons[0]).slug}`);
  const [kind, value] = choice.split(":");
  const inLevel = kind === "level" ? content.lessons.filter((l) => l.level === (value as Level)) : [];
  const [at, setAt] = useState(0);
  const [view, setView] = useState<"play" | "done" | "check">("play");
  const [auto, setAuto] = useState(false);
  const [round, setRound] = useState(0);
  const mine = (test: (id: string) => boolean) => Object.keys(state.words).filter(test).flatMap((id) => words.get(id) ?? []);
  const learned = mine((id) => !!state.words[id].learnedAt || state.words[id].box > 0), favourites = mine((id) => state.words[id].favorite);
  const lesson: Lesson | undefined = kind === "lesson" ? content.lessons.find((l) => l.slug === value) : inLevel[at];
  // A list of the learner's own words must not change while it is playing.
  const [own, setOwn] = useState<Word[]>([]);
  const list = lesson?.words ?? own;
  const title = lesson?.title ?? t(value === "learned" ? "My learned words" : "Favourite words");
  const following = kind === "level" ? inLevel[at + 1] : lesson && content.lessons[content.lessons.indexOf(lesson) + 1];
  const heardIn = (lv: Level) => content.lessons.filter((l) => l.level === lv && state.heard.includes(l.slug)).length;

  const choose = (v: string) => {
    const [k, x] = v.split(":");
    setChoice(v); setView("play"); setAuto(false); setRound((n) => n + 1);
    setAt(k === "level" ? nextUnheard(content.lessons.filter((l) => l.level === x), state.heard) : 0);
    if (k === "mine") setOwn(x === "learned" ? learned : favourites);
  };
  const goNext = () => {
    if (!following) return;
    setAuto(true); setView("play");
    if (kind === "level") setAt(at + 1); else setChoice(`lesson:${following.slug}`);
  };
  const finish = () => {
    act.heard(lesson?.slug ?? null);
    if (kind === "level" && following) { setAuto(true); setAt(at + 1); } else setView("done");
  };
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title={t("Listening")}>{t("Learn a whole lesson with your ears. Press play once, then just listen and repeat.")}</PageTitle>
      <div className="mb-6 rounded-2xl bg-soft p-5">
        <label className="block"><span className="mb-1.5 block font-semibold">{t("What do you want to hear?")}</span>
          <Select id="listen-to" value={choice} onChange={(e) => choose(e.target.value)} className="text-lg font-semibold">
            <optgroup label={t("Whole level, one lesson after another")}>{LEVELS.map((lv) => <option key={lv} value={`level:${lv}`}>{lv} {t(LEVEL_NAMES[lv])} ({t("{n} of {total} heard", { n: heardIn(lv), total: content.lessons.filter((l) => l.level === lv).length })})</option>)}</optgroup>
            {(learned.length > 0 || favourites.length > 0) && <optgroup label={t("My words")}>{learned.length > 0 && <option value="mine:learned">{t("My learned words")} ({learned.length})</option>}{favourites.length > 0 && <option value="mine:favorites">{t("Favourite words")} ({favourites.length})</option>}</optgroup>}
            {LEVELS.map((lv) => <optgroup key={lv} label={`${lv} ${t(LEVEL_NAMES[lv])}`}>{content.lessons.filter((l) => l.level === lv).map((l) => <option key={l.slug} value={`lesson:${l.slug}`}>{state.heard.includes(l.slug) ? "✓ " : ""}{l.title}</option>)}</optgroup>)}
          </Select></label>
        {lesson && <p className="mt-2 text-muted"><Khmer>{lesson.khmer}</Khmer></p>}
      </div>
      {view === "check" ? <Checkup key={`${choice}:${round}`} words={list} back={() => setView("done")} />
        : view === "done" ? (
          <section className="rounded-3xl bg-good-soft p-6 sm:p-9">
            <h2 className="flex items-center gap-3 text-3xl font-extrabold leading-tight"><Headphones className="size-8 text-good" aria-hidden />{t("You heard the whole lesson")}</h2>
            <p className="mt-2 text-lg">{title}. {t("Now see how much you caught.")}</p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button size="lg" onClick={() => { setRound(round + 1); setView("check"); }}>{t("Check what I heard")}</Button>
              {following && <Button size="lg" variant="outline" onClick={goNext}>{t("Next lesson")}: {following.title}</Button>}
              <Button size="lg" variant="ghost" onClick={() => { setAuto(true); setRound(round + 1); setView("play"); }}>{t("Listen again")}</Button>
            </div>
          </section>
        ) : list.length > 0 && <ListenPlayer key={`${lesson?.slug ?? choice}:${round}`} words={list} title={title} subtitle={kind === "level" ? t("Lesson {n} of {total}", { n: at + 1, total: inLevel.length }) : undefined} autoPlay={auto} onFinish={finish} />}
    </div>
  );
}
/** Hear a sentence and pick its meaning. The English text appears only after answering. */
function Checkup({ words, back }: { words: Word[]; back: () => void }) {
  const { content, settings } = useLearner();
  const act = useActions();
  const [qs] = useState(() => { const lv = words[0].level; return listeningCheck(words, words.length >= 8 ? words : content.lessons.filter((l) => l.level === lv).flatMap((l) => l.words)); });
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (picked) nextRef.current?.focus(); }, [picked]);
  const q = qs[i];
  if (!q) return (
    <section className="rounded-3xl bg-soft p-6 sm:p-9"><h2 className="text-3xl font-extrabold">{t("{n} out of {total}", { n: right, total: qs.length })}</h2><p className="mt-2 text-lg">{t(right === qs.length ? "Perfect. Your ears are ready for the next lesson." : right * 2 >= qs.length ? "Good listening. Hear the lesson once more to catch the rest." : "This one is still new. Listen to the lesson again, more slowly.")}</p><Button size="lg" className="mt-6" onClick={back}>{t("Continue")}</Button></section>
  );
  const answer = (w: Word) => {
    if (picked) return;
    const ok = w.id === q.word.id;
    setPicked(w.id); if (ok) setRight(right + 1);
    act.word(q.word.id, { type: "review", correct: ok });
  };
  const text = plainExample(q.word.example);
  return (
    <section>
      <div className="mb-6 flex items-center gap-4"><Progress value={(i / qs.length) * 100} label={t("Progress")} /><span className="shrink-0 tabular-nums text-muted">{t("{n} of {total}", { n: i + 1, total: qs.length })}</span></div>
      <h2 className="mb-4 text-[28px] font-bold leading-tight">{t("Listen. What does it mean?")}</h2>
      <div className="mb-6 flex flex-wrap gap-2"><PlayButton id={`lc:${i}`} text={text} label={t("Play")} variant="accent" showLabel /><PlayButton id={`lc:${i}`} slow text={text} label={t("Play slowly")} variant="outline" showLabel /></div>
      <div className="grid gap-3">{q.options.map((w) => { const ok = picked && w.id === q.word.id, bad = picked === w.id && w.id !== q.word.id; return <button key={w.id} type="button" aria-disabled={!!picked} onClick={() => answer(w)} className={cn("flex min-h-14 items-center gap-3 rounded-xl border-2 border-line bg-surface px-5 py-3 text-left text-lg", !picked && "hover:border-brand", ok && "border-good bg-good-soft", bad && "border-bad bg-bad-soft")}><span className="flex-1">{settings.showKhmer ? <span lang="km">{w.exampleKhmer}</span> : plainExample(w.example)}</span>{ok && <Check className="text-good" aria-label={t("Correct answer")} />}{bad && <X className="text-bad" aria-label={t("Your answer")} />}</button>; })}</div>
      {picked && <div className={cn("mt-6 rounded-2xl p-5", picked === q.word.id ? "bg-good-soft" : "bg-bad-soft")}><p role="status" className="text-xl font-bold">{t(picked === q.word.id ? "Correct" : "Not quite")}</p><p className="mt-1 text-lg">{text}</p><Button ref={nextRef} className="mt-4" onClick={() => { setPicked(null); setI(i + 1); }}>{t("Continue")}</Button></div>}
    </section>
  );
}
