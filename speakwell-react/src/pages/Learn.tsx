import { Check, Drama, Dumbbell, Headphones, MessagesSquare, PenLine, SquareStack } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useParams } from "react-router-dom";
import { LEVELS, SCENES, type Level } from "@/shared";
import { Badge, Input, Progress } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { CategoryIcon, Khmer, LessonsByLevel, LEVEL_ABOUT, LEVEL_NAMES, PageTitle, WordCard, WordRow } from "@/components/shared";
import { isComplete, learnedIn, nextLesson, useLearner } from "@/lib/store";
import { catName, getLang, lessonSummary, t } from "@/lib/i18n";
import { cn, percent } from "@/lib/utils";
import { NotFound } from "./NotFound";

const ByTabs = () => <nav aria-label={t("Lessons")} className="mb-8 flex w-fit rounded-xl bg-soft p-1">{[["/levels", "By level"], ["/categories", "By topic"]].map(([to, name]) => <NavLink key={to} to={to} className={({ isActive }) => cn("flex min-h-11 items-center rounded-lg px-5 font-semibold", isActive ? "bg-brand text-brand-ink" : "text-muted hover:text-ink")}>{t(name)}</NavLink>)}</nav>;

export function Levels() {
  const { level } = useParams();
  const { content, state, settings } = useLearner();
  if (level) {
    if (!LEVELS.includes(level as Level)) return <NotFound />;
    return <><PageTitle back={{ to: "/levels", label: t("All levels") }} title={`${level} ${t(LEVEL_NAMES[level as Level])}`} /><LessonsByLevel levels={[level as Level]} /></>;
  }
  return (
    <>
      <ByTabs />
      <PageTitle title={t("Five levels, one step at a time")} action={<Button asChild variant="soft"><Link to="/level-test">{t("Take the level test")}</Link></Button>}>{t("Start where you feel comfortable. Nothing is locked.")}</PageTitle>
      <ol className="space-y-3">
        {LEVELS.map((lv, i) => {
          const lessons = content.lessons.filter((l) => l.level === lv);
          const words = lessons.flatMap((l) => l.words);
          const done = learnedIn(state, words);
          return (
            <li key={lv} style={{ "--step": `${i * 3}%` } as React.CSSProperties} className="lg:ml-[var(--step)]">
              <Link to={`/levels/${lv}`} className="bubble-a grid items-center gap-x-6 gap-y-3 border border-line bg-surface p-5 transition-colors hover:border-brand sm:grid-cols-[5rem_minmax(0,1fr)_14rem] sm:p-6">
                <span className="text-5xl font-extrabold tracking-tight text-brand">{lv}</span>
                <span><span className="flex flex-wrap items-center gap-2 text-xl font-bold">{t(LEVEL_NAMES[lv])}{settings.level === lv && <Badge tone="warn">{t("Your level")}</Badge>}</span><span className="text-muted">{t(LEVEL_ABOUT[lv])}</span></span>
                <span><Progress value={percent(done, words.length)} label={`${lv} ${t("Progress")}`} /><span className="mt-1.5 block text-sm text-muted">{t("{lessons} lessons, {n} of {total} learned", { lessons: lessons.length, n: done, total: words.length })}</span></span>
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}
export function Categories() {
  const { content, state, words } = useLearner();
  const [q, setQ] = useState("");
  const find = q.trim().toLowerCase();
  const found = find ? [...words.values()].filter((w) => `${w.term} ${w.definition} ${w.khmer} ${w.synonyms.join(" ")}`.toLowerCase().includes(find)).slice(0, 30) : [];
  return (
    <>
      <ByTabs />
      <PageTitle title={t("What do you want to talk about?")} />
      <label className="mb-8 block max-w-xl"><span className="mb-1.5 block font-semibold">{t("Search all words")}</span><Input id="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("English or Khmer, such as tired or ហត់")} /></label>
      {find ? (found.length ? <ul>{found.map((w) => <WordRow key={w.id} word={w} />)}</ul> : <p className="text-lg text-muted">{t('No words match "{q}". Try a shorter word.', { q })}</p>) : (
        <ul className="grid gap-x-10 sm:grid-cols-2">
          {content.categories.map((c) => (
            <li key={c.slug} className="flex gap-4 border-b border-line py-5">
              <span className="bubble-a grid size-13 shrink-0 place-items-center bg-lotus text-lotus-ink"><CategoryIcon name={c.icon} className="size-6" /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold leading-snug">{catName(c)}</h2>
                {getLang() === "en" && <Khmer className="text-[15px] text-muted">{c.khmer}</Khmer>}
                <ul className="mt-1">
                  {content.lessons.filter((l) => l.category === c.slug).map((l) => (
                    <li key={l.slug}><Link to={`/lessons/${l.slug}`} className="group flex min-h-11 items-center gap-3"><span className="flex-1 font-semibold text-brand underline-offset-4 group-hover:underline">{l.title}</span><Badge tone="level">{l.level}</Badge><span className="min-w-10 text-right text-sm text-muted">{isComplete(state, l) ? t("Complete") : `${learnedIn(state, l.words)}/${l.words.length}`}</span></Link></li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
export function LessonDetail() {
  const { slug } = useParams();
  const { content, state } = useLearner();
  const lesson = content.lessons.find((l) => l.slug === slug);
  if (!lesson) return <NotFound />;
  const cat = content.categories.find((c) => c.slug === lesson.category)!;
  const done = learnedIn(state, lesson.words);
  const next = done === lesson.words.length ? nextLesson(content, state) : undefined;
  const scene = SCENES.find((s) => s.lesson === slug);
  const steps = [[`/listening/${slug}`, "Listen", Headphones], [`/flashcards/${slug}`, "Flashcards", SquareStack], [`/speaking/${slug}`, "Speaking", MessagesSquare], [`/quiz/${slug}`, "Quiz", Dumbbell], [`/writing/${slug}`, "Writing", PenLine]] as const;
  return (
    <>
      <PageTitle back={{ to: "/categories", label: catName(cat) }} title={lesson.title}>
        <Khmer>{lesson.khmer}</Khmer><p>{lessonSummary(lesson)}</p>
      </PageTitle>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <Badge tone="level">{lesson.level} {t(LEVEL_NAMES[lesson.level])}</Badge>
        <div className="flex min-w-60 flex-1 items-center gap-3 sm:max-w-sm"><Progress value={percent(done, lesson.words.length)} label={t("Lesson progress")} /><span className="shrink-0 text-muted">{t("{n} of {total} learned", { n: done, total: lesson.words.length })}</span></div>
      </div>
      <div className="mb-10 flex flex-wrap gap-2.5">{steps.map(([to, label, Icon], i) => <Button key={to} asChild variant={i ? "outline" : "default"}><Link to={to}><Icon aria-hidden />{t(label)}</Link></Button>)}{scene && <Button asChild variant="outline"><Link to={`/role-play/${scene.id}`}><Drama aria-hidden />{t("Role-play")}</Link></Button>}</div>
      {next && <p className="mb-8 flex flex-wrap items-center gap-3 rounded-2xl bg-good-soft p-5 text-lg"><Check className="size-6 text-good" aria-hidden /><span className="flex-1">{t("You've learned every word here. Next up:")} <b>{next.title}</b></span><Button asChild><Link to={`/lessons/${next.slug}`}>{t("Start next lesson")}</Link></Button></p>}
      <section aria-labelledby="patterns" className="mb-6 rounded-2xl bg-soft p-5 sm:p-6">
        <h2 id="patterns" className="text-xl font-bold">{t("Sentence patterns to try")}</h2>
        <ul className="mt-3 flex flex-wrap gap-2.5">{lesson.patterns.map((p) => <li key={p} className="bubble-a border border-line bg-surface px-4 py-2.5 text-lg">{p}</li>)}</ul>
      </section>
      <section aria-label={t("Words and expressions")}>{lesson.words.map((w) => <WordCard key={w.id} word={w} />)}</section>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-soft p-6"><p className="text-xl font-bold">{t("Now say them out loud.")}</p><Button asChild size="lg" variant="accent"><Link to={`/speaking/${slug}`}>{t("Start speaking")}</Link></Button></div>
    </>
  );
}
