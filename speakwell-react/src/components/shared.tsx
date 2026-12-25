import type { Lesson, Line, Word } from "@/shared";
import { isMarked, LEVELS, plainExample, speakable, splitExample, type Level } from "@/shared";
import {
  ArrowLeft, AudioLines, Briefcase, Bus, Check, CircleHelp, Coffee, GraduationCap, Guitar, Hand, HandHelping, HeartPulse, House, Lightbulb,
  MessageSquareQuote, Mic, Puzzle, Quote, Scale, ShoppingBag, Smartphone, Smile, Square, Star, Sunrise, TriangleAlert, Turtle, Users, UtensilsCrossed, Volume2, Wrench, type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Badge, Card, Progress } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { speak, stopSpeaking, usePlaying } from "@/lib/speech";
import { learnedIn, useActions, useLearner } from "@/lib/store";
import { getLang, lessonSummary, t } from "@/lib/i18n";
import { cn, percent } from "@/lib/utils";

export const LEVEL_NAMES: Record<Level, string> = { A1: "Beginner", A2: "Elementary", B1: "Intermediate", B2: "Upper intermediate", C1: "Advanced" };
export const LEVEL_ABOUT: Record<Level, string> = {
  A1: "Basic daily words and simple expressions.",
  A2: "Everyday activities and familiar situations.",
  B1: "Opinions, feelings and experiences.",
  B2: "Phrasal verbs, collocations and more fluent talk.",
  C1: "Nuance, tact and natural, confident speech.",
};
const ICONS: Record<string, LucideIcon> = { Hand, Sunrise, House, UtensilsCrossed, ShoppingBag, Bus, CircleHelp, HandHelping, HeartPulse, Guitar, GraduationCap, Smile, Users, Briefcase, MessageSquareQuote, Lightbulb, Smartphone, Wrench, Coffee, Puzzle, AudioLines, Scale, Quote, Mic };
export const CategoryIcon = ({ name, className }: { name: string; className?: string }) => { const I = ICONS[name] ?? Quote; return <I className={className} aria-hidden />; };

export function PageTitle({ title, children, back, action }: { title: string; children?: ReactNode; back?: { to: string; label: string }; action?: ReactNode }) {
  return (
    <header className="mb-8">
      {back && <Link to={back.to} className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline"><ArrowLeft className="size-5" aria-hidden />{back.label}</Link>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl"><h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-[44px]">{title}</h1>{children && <div className="mt-3 text-lg text-muted">{children}</div>}</div>
        {action}
      </div>
    </header>
  );
}
export const Khmer = ({ children, className, force }: { children: string; className?: string; force?: boolean }) => {
  const { settings } = useLearner();
  return settings.showKhmer || force ? <span lang="km" className={className}>{children}</span> : null;
};
export const Ipa = ({ children, className }: { children: string; className?: string }) => <span className={cn("font-ipa", className)}>{children}</span>;

/** Plays a word, sentence or conversation. Pressing it again stops the sound. */
export function PlayButton({ id, text, label, slow, variant = "soft", className, showLabel }: { id: string; text: string | string[]; label: string; slow?: boolean; variant?: "soft" | "accent" | "ghost" | "outline"; className?: string; showLabel?: boolean }) {
  const { settings } = useLearner();
  const key = slow ? `${id}:slow` : id;
  const on = usePlaying() === key;
  const Icon = on ? Square : slow ? Turtle : Volume2;
  const name = on ? t("Stop") : label;
  return (
    <Button variant={variant} size={showLabel ? "sm" : "icon"} className={className} aria-label={name} title={name}
      onClick={async (e) => {
        e.stopPropagation();
        if (on) return stopSpeaking();
        const ok = await speak(key, text, { accent: settings.accent, rate: slow ? Math.max(0.5, settings.rate * 0.65) : settings.rate });
        if (!ok) toast(t("This device has no English voice. Try Chrome, Edge or Safari."), "error");
      }}>
      <Icon aria-hidden />{showLabel && name}
    </Button>
  );
}
export const Example = ({ text, className }: { text: string; className?: string }) => (
  <span className={className}>{splitExample(text).map((p, i) => (p.target ? <b key={i} className="font-bold text-brand">{p.text}</b> : <span key={i}>{p.text}</span>))}</span>
);
export function Conversation({ lines, onField, large }: { lines: Line[]; onField?: boolean; large?: boolean }) {
  return (
    <div className={cn("flex flex-col gap-2.5", large && "gap-4")}>
      {lines.map((l, i) => (
        <p key={i} className={cn("max-w-[88%] px-4 py-2.5", large && "px-5 py-3.5 text-xl leading-snug sm:text-2xl",
          l.speaker === "A" ? "bubble-a self-start" : "bubble-b self-end",
          l.speaker === "A" ? (onField ? "bg-white text-[#2a1521]" : "bg-lotus text-lotus-ink") : "bg-saffron text-saffron-ink")}>
          <span className="sr-only">{l.speaker}: </span>{l.text}
        </p>
      ))}
    </div>
  );
}
export const Labels = ({ word }: { word: Word }) => <>{word.labels.map((l) => <Badge key={l} tone="warn">{t(l === "UK" ? "British" : l === "US" ? "American" : l[0].toUpperCase() + l.slice(1))}</Badge>)}</>;

export function WordFlags({ word }: { word: Word }) {
  const { state } = useLearner();
  const act = useActions();
  const p = state.words[word.id];
  const known = !!p?.learnedAt || isMarked(p);
  const knownLabel = t(p?.learnedAt ? "Learned" : known ? "Marked. Take a quiz to prove it" : "I know this");
  const flag = (on: boolean | undefined, tone: string) => cn(on && tone);
  return (
    <div className="flex gap-1.5">
      <Button variant="ghost" size="icon" aria-pressed={!!p?.favorite} aria-label={`${t("Favourite")}: ${word.term}`} title={t("Favourite")} className={flag(p?.favorite, "bg-saffron-soft")} onClick={() => act.favorite(word.id, !p?.favorite)}><Star aria-hidden className={cn(p?.favorite && "fill-saffron")} /></Button>
      <Button variant="ghost" size="icon" aria-pressed={!!p?.difficult} aria-label={`${t("Difficult")}: ${word.term}`} title={t("Difficult")} className={flag(p?.difficult, "bg-bad-soft text-bad")} onClick={() => act.difficult(word.id, !p?.difficult)}><TriangleAlert aria-hidden /></Button>
      <Button variant="ghost" size="icon" aria-pressed={known} aria-label={`${knownLabel}: ${word.term}`} title={knownLabel} className={flag(known, p?.learnedAt ? "bg-good-soft text-good" : "bg-saffron-soft")} onClick={() => act.known(word.id, !known)}><Check aria-hidden /></Button>
    </div>
  );
}
const Row = ({ name, children }: { name: string; children: ReactNode }) => <div className="sm:grid sm:grid-cols-[9rem_1fr] sm:gap-3"><dt className="font-semibold text-muted">{name}</dt><dd>{children}</dd></div>;

export function WordCard({ word }: { word: Word }) {
  return (
    <article id={word.id} className="scroll-mt-24 border-t border-line py-8 first:border-t-0">
      <div className="grid gap-x-10 gap-y-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div>
          <div className="flex items-start gap-3">
            <PlayButton id={word.id} text={speakable(word.term)} label={`${t("Listen")}: ${word.term}`} className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <h3 className="text-[28px] font-bold leading-tight">{word.term}</h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-muted"><Ipa>{word.ipa}</Ipa><span>{t(word.pos)}</span><Badge tone="level">{word.level}</Badge><Labels word={word} /></div>
            </div>
            <PlayButton id={word.id} slow text={speakable(word.term)} label={t("Listen slowly")} variant="ghost" />
          </div>
          <p className="mt-4 text-lg">{word.definition[0].toUpperCase() + word.definition.slice(1)}.</p>
          <Khmer className="text-lg text-brand">{word.khmer}</Khmer>
          <dl className="mt-4 space-y-2">
            {word.collocations.length > 0 && <Row name={t("Goes with")}>{word.collocations.join("; ")}</Row>}
            {word.synonyms.length > 0 && <Row name={t("Also say")}>{word.synonyms.join("; ")}</Row>}
            {word.related.length > 0 && <Row name={t("Related")}>{word.related.join(", ")}</Row>}
          </dl>
          <div className="mt-3 -ml-2"><WordFlags word={word} /></div>
        </div>
        <div className="space-y-4">
          <div className="flex items-start gap-2"><p className="flex-1 text-lg"><Example text={word.example} /><br /><Khmer className="text-base text-muted">{word.exampleKhmer}</Khmer></p><PlayButton id={`${word.id}:ex`} text={plainExample(word.example)} label={t("Listen to the example")} variant="ghost" /></div>
          <Conversation lines={word.conversation} />
          <PlayButton id={`${word.id}:conv`} text={word.conversation.map((l) => l.text)} label={t("Play conversation")} variant="ghost" showLabel className="-ml-2" />
          {word.note && <p className="rounded-xl bg-saffron-soft px-4 py-3"><b className="font-semibold">{t("Usage note.")} </b>{getLang() === "km" && word.noteKhmer ? <span lang="km">{word.noteKhmer}</span> : word.note}</p>}
        </div>
      </div>
    </article>
  );
}
export function LessonCard({ lesson, to }: { lesson: Lesson; to?: string }) {
  const { state, content } = useLearner();
  const done = learnedIn(state, lesson.words);
  const cat = content.categories.find((c) => c.slug === lesson.category)!;
  return (
    <Link to={to ?? `/lessons/${lesson.slug}`} className="group flex flex-col rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-brand">
      <div className="flex items-center justify-between"><CategoryIcon name={cat.icon} className="size-7 text-brand" /><Badge tone="level">{lesson.level}</Badge></div>
      <h3 className="mt-4 text-xl font-bold leading-snug group-hover:text-brand">{lesson.title}</h3>
      <Khmer className="text-[15px] text-muted">{lesson.khmer}</Khmer>
      <p className="mb-5 mt-1.5 text-muted">{lessonSummary(lesson)}</p>
      <div className="mt-auto"><Progress value={percent(done, lesson.words.length)} label={`${lesson.title}: ${t("Progress")}`} /><p className="mt-2 text-sm text-muted">{done === lesson.words.length ? t("Complete") : t("{n} of {total} learned", { n: done, total: lesson.words.length })}</p></div>
    </Link>
  );
}
export function LessonsByLevel({ to, levels = LEVELS }: { to?: (l: Lesson) => string; levels?: readonly Level[] }) {
  const { content } = useLearner();
  return (
    <div className="space-y-12">
      {levels.map((lv) => {
        const lessons = content.lessons.filter((l) => l.level === lv);
        return (
          <section key={lv} aria-labelledby={`lv-${lv}`}>
            <h2 id={`lv-${lv}`} className="text-2xl font-bold">{lv} {t(LEVEL_NAMES[lv])}</h2>
            <p className="mb-5 text-muted">{t(LEVEL_ABOUT[lv])} {t("{n} lessons.", { n: lessons.length })}</p>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{lessons.map((l) => <LessonCard key={l.slug} lesson={l} to={to?.(l)} />)}</div>
          </section>
        );
      })}
    </div>
  );
}
export const Empty = ({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) => (
  <Card className="flex flex-col items-start gap-3 bg-soft py-10 sm:px-10"><h2 className="text-2xl font-bold">{title}</h2><p className="max-w-prose text-muted">{children}</p>{action}</Card>
);
/** Compact row used in favourites, review and progress lists. */
export function WordRow({ word, extra }: { word: Word; extra?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line py-4 last:border-b-0">
      <PlayButton id={word.id} text={speakable(word.term)} label={`${t("Listen")}: ${word.term}`} />
      <div className="min-w-0 flex-1 basis-52"><Link to={`/lessons/${word.id.split("--")[0]}#${word.id}`} className="text-lg font-bold hover:text-brand hover:underline">{word.term}</Link> <Ipa className="text-muted">{word.ipa}</Ipa><p className="text-muted">{word.definition}</p><Khmer className="text-[15px]">{word.khmer}</Khmer></div>
      {extra}<WordFlags word={word} />
    </li>
  );
}
