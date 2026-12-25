import { BookOpen, Check, CirclePlay, Flame, Play } from "lucide-react";
import type { ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { LEVELS, isMarked, localDay, PLAN_STEPS, speakable } from "@/shared";
import { Badge, Card, Progress } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { Conversation, Ipa, Khmer, LessonCard, LEVEL_ABOUT, LEVEL_NAMES, PlayButton } from "@/components/shared";
import { hasSeenGuide } from "@/components/WelcomeVideo";
import { currentLesson, dailyWords, learnedIn, nextLesson, useActions, useLearner } from "@/lib/store";
import { lessonSummary, t } from "@/lib/i18n";
import { STEP } from "@/pages/Today";
import { cn, percent } from "@/lib/utils";

const Stat = ({ to, name, value, children }: { to: string; name: string; value: ReactNode; children: ReactNode }) => (
  <Link to={to} className="block p-5 transition-colors hover:bg-soft"><p className="font-semibold text-muted">{name}</p><p className="my-1 text-[34px] font-extrabold leading-tight tabular-nums">{value}</p><p className="text-[15px] text-muted">{children}</p></Link>
);
export function Dashboard() {
  const { content, state, settings, words, streak } = useLearner();
  const act = useActions();
  if (!hasSeenGuide()) return <Navigate to="/guide" replace />;
  const today = state.activity[localDay()] ?? { words: 0, quizzes: 0, speaking: 0 };
  const daily = dailyWords(content, state);
  const hero = daily[0];
  const current = currentLesson(content, state);
  const next = nextLesson(content, state);
  const goOn = current ?? next;
  const after = goOn ? content.lessons.indexOf(goOn) + 1 : 0;
  const recommended = [...content.lessons.slice(after), ...content.lessons.slice(0, after)].find((l) => l !== goOn && learnedIn(state, l.words) < l.words.length);
  const recent = Object.entries(state.words).filter(([id, p]) => p.learnedAt && words.has(id)).sort((a, b) => b[1].learnedAt!.localeCompare(a[1].learnedAt!)).slice(0, 6).map(([id]) => words.get(id)!);
  const total = Object.entries(state.words).filter(([id, p]) => p.learnedAt && words.has(id)).length;
  const lastQuizzes = state.quizzes.slice(-10);
  const quizAvg = percent(lastQuizzes.reduce((n, q) => n + q.score, 0), lastQuizzes.reduce((n, q) => n + q.total, 0));
  const waiting = Object.entries(state.words).filter(([id, p]) => isMarked(p) && words.has(id)).length;
  const planDone = state.plan.day === localDay() ? state.plan.done.length : 0;
  const fresh = !Object.keys(state.activity).length;

  return (
    <>
      <section className="krama -mx-4 -mt-8 overflow-hidden bg-field px-4 pb-8 pt-7 text-field-ink sm:-mx-8 sm:px-8 sm:pb-9 sm:pt-9 lg:mx-0 lg:mt-0 lg:rounded-3xl lg:p-10">
        <div className="grid items-center gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] xl:gap-10">
          <div>
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-[46px]">{settings.name ? t("Ready to talk, {name}?", { name: settings.name }) : t("Ready to talk?")}</h1>
            <p className="mt-3 max-w-md text-base leading-relaxed text-field-ink/85 sm:text-lg">{goOn ? (current ? t('You\'re part way through "{title}".', { title: goOn.title }) : `${t('Start with "{title}".', { title: goOn.title })} ${lessonSummary(goOn)}`) : t("You've learned every lesson. Keep your words fresh with a review.")}</p>

            {/* Primary CTA + clean side-by-side secondary action buttons */}
            <div className="mt-5 max-w-md space-y-2.5">
              <Button asChild size="lg" variant="accent" className="w-full justify-center shadow-md sm:w-auto">
                <Link to="/today"><Play className="fill-current" aria-hidden />{t(planDone === 4 ? "Today's plan is done" : planDone ? "Continue today's plan" : "Start today's plan")}</Link>
              </Button>
              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
                <Button asChild size="default" variant="ghost" className="min-h-11 justify-center border border-white/25 bg-white/10 px-3 text-sm font-semibold text-field-ink hover:bg-white/20 sm:px-4 sm:text-[15px]">
                  <Link to={goOn ? `/lessons/${goOn.slug}` : "/review"}><BookOpen className="size-4 shrink-0" aria-hidden /><span className="truncate">{t(goOn ? "Open the lesson" : "Review words")}</span></Link>
                </Button>
                <Button asChild size="default" variant="ghost" className="min-h-11 justify-center border border-white/25 bg-white/10 px-3 text-sm font-semibold text-field-ink hover:bg-white/20 sm:px-4 sm:text-[15px]">
                  <Link to="/guide"><CirclePlay className="size-4 shrink-0 text-saffron" aria-hidden /><span className="truncate">{t("Watch guide")}</span></Link>
                </Button>
              </div>
            </div>

            {/* 4-step daily checklist inside a clean subtle panel */}
            <ol className="mt-5 grid max-w-md grid-cols-2 gap-x-4 gap-y-2.5 rounded-2xl border border-white/15 bg-black/20 p-3.5 text-sm sm:p-4 sm:text-[15px]">
              {PLAN_STEPS.map((s) => {
                const [name, Icon] = STEP[s], ok = state.plan.day === localDay() && state.plan.done.includes(s);
                return (
                  <li key={s} className={cn("flex items-start gap-2 leading-snug", ok && "text-saffron")}>
                    {ok ? <Check className="mt-0.5 size-4 shrink-0 sm:size-5" aria-label={t("Done")} /> : <Icon className="mt-0.5 size-4 shrink-0 text-field-ink/80 sm:size-5" aria-hidden />}
                    <span>{t(name)}</span>
                  </li>
                );
              })}
            </ol>

            {/* Today's goal progress */}
            <div className="mt-5 max-w-md">
              <div className="mb-2 flex justify-between gap-4 text-sm font-semibold sm:text-base"><span>{t("Today's goal")}</span><span className="tabular-nums text-saffron">{t("{n} of {total} words", { n: today.words, total: settings.dailyGoal })}</span></div>
              <Progress onField value={Math.min(100, percent(today.words, settings.dailyGoal))} label={t("Today's goal")} />
            </div>
          </div>
          <div className="rounded-2xl border border-white/15 bg-black/15 p-4 sm:p-5">
            <Conversation lines={hero.conversation} onField large />
            <div className="mt-4 flex items-center gap-3 border-t border-white/15 pt-4">
              <PlayButton id="hero" variant="accent" text={hero.conversation.map((l) => l.text)} label={t("Play conversation")} />
              <p className="min-w-0 leading-snug"><Link to={`/lessons/${hero.id.split("--")[0]}#${hero.id}`} className="text-lg font-bold underline decoration-2 underline-offset-4 sm:text-xl">{hero.term}</Link> <Ipa className="text-sm text-field-ink/80">{hero.ipa}</Ipa><br /><Khmer className="text-sm text-field-ink/90 sm:text-base">{hero.khmer}</Khmer></p>
            </div>
          </div>
        </div>
      </section>

      {fresh && (
        <section className="mt-10" aria-labelledby="pick">
          <h2 id="pick" className="text-2xl font-bold">{t("How much English do you speak now?")}</h2>
          <p className="mb-4 text-muted">{t("Not sure? A short test can tell you.")} <Link to="/level-test" className="font-semibold text-brand underline">{t("Take the level test")}</Link></p>
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
            {LEVELS.map((l) => <button key={l} type="button" aria-pressed={settings.level === l} onClick={() => act.settings({ level: l })} className="flex flex-col rounded-xl border-2 border-line p-4 text-left transition-colors hover:border-brand aria-pressed:border-brand aria-pressed:bg-lotus aria-pressed:text-lotus-ink"><b>{l} {t(LEVEL_NAMES[l])}</b><span className="text-[15px]">{t(LEVEL_ABOUT[l])}</span></button>)}
          </div>
        </section>
      )}

      <section aria-label={t("Your numbers")} className="mt-10 grid divide-line overflow-hidden rounded-2xl border border-line max-xl:divide-y sm:grid-cols-2 xl:grid-cols-5 xl:divide-x">
        <Stat to="/levels" name={t("Level")} value={settings.level}>{t(LEVEL_NAMES[settings.level])}</Stat>
        <Stat to="/progress" name={t("Streak")} value={<span className="inline-flex items-center gap-2">{streak}<Flame className={streak ? "size-7 fill-saffron text-saffron" : "size-7 text-muted"} aria-hidden /></span>}>{t(streak ? (streak === 1 ? "day in a row" : "days in a row") : "Learn one word to start")}</Stat>
        <Stat to="/progress" name={t("Learned")} value={total}>{t("of {n} expressions", { n: words.size })}</Stat>
        <Stat to="/quiz" name={t("Quiz average")} value={lastQuizzes.length ? `${quizAvg}%` : "0"}>{lastQuizzes.length ? t("last {n} quizzes", { n: lastQuizzes.length }) : t("No quizzes yet")}</Stat>
        <Stat to="/speaking" name={t("Speaking")} value={state.speaking.length}>{t(state.speaking.length === 1 ? "answer given" : "answers given")}</Stat>
      </section>

      {waiting > 0 && <p className="mt-6 flex flex-wrap items-center gap-4 rounded-2xl bg-saffron-soft p-5 text-lg"><span className="flex-1 basis-60">{t(waiting === 1 ? "{n} word is waiting for you to prove you know it." : "{n} words are waiting for you to prove you know them.", { n: waiting })}</span><Button asChild><Link to="/quiz/marked">{t("Prove it in a quiz")}</Link></Button></p>}

      <div className="mt-12 grid gap-10 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-labelledby="today">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 id="today" className="text-2xl font-bold">{t("Today's five words")}</h2><Button asChild variant="soft" size="sm"><Link to="/flashcards/daily">{t("Practise with cards")}</Link></Button></div>
          <ul>
            {daily.map((w) => (
              <li key={w.id} className="flex items-center gap-4 border-b border-line py-3.5 last:border-0">
                <PlayButton id={`d:${w.id}`} text={speakable(w.term)} label={`${t("Listen")}: ${w.term}`} />
                <div className="min-w-0 flex-1"><Link to={`/lessons/${w.id.split("--")[0]}#${w.id}`} className="text-lg font-bold hover:text-brand hover:underline">{w.term}</Link><p className="text-muted">{w.definition}</p><Khmer className="text-[15px]">{w.khmer}</Khmer></div>
                {state.words[w.id]?.learnedAt && <Badge className="bg-good-soft text-good">{t("Learned")}</Badge>}
              </li>
            ))}
          </ul>
        </section>
        <div className="space-y-10">
          {recommended && <section aria-labelledby="next"><h2 id="next" className="mb-3 text-2xl font-bold">{t("Recommended next")}</h2><LessonCard lesson={recommended} /></section>}
          <section aria-labelledby="recent">
            <h2 id="recent" className="mb-3 text-2xl font-bold">{t("Recently learned")}</h2>
            {recent.length ? <ul className="flex flex-wrap gap-2">{recent.map((w) => <li key={w.id}><Link to={`/lessons/${w.id.split("--")[0]}#${w.id}`} className="bubble-a flex min-h-11 items-center bg-lotus px-4 font-semibold text-lotus-ink hover:underline">{w.term}</Link></li>)}</ul>
              : <Card className="bg-soft text-muted">{t("Words you mark as learned appear here.")}</Card>}
          </section>
        </div>
      </div>
    </>
  );
}
