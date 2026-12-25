import { ArrowLeft, Check, PenLine, RotateCcw, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { buildWriting, checkWriting, compareText, isStudied, plainExample, sameWords, sentenceTiles, shuffle, speakable, WRITING_TOPICS, LEVELS, type Lesson, type Task, type Word, type Writing, type WritingCheck } from "@/shared";
import { Input, Progress, Select, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { Empty, Example, Khmer, LEVEL_NAMES, PageTitle, PlayButton } from "@/components/shared";
import { getLang, t } from "@/lib/i18n";
import { currentLesson, nextLesson, useActions, useLearner } from "@/lib/store";
import { cn, storage } from "@/lib/utils";

/* ---------- The writing page: everything below happens here, without leaving it ---------- */
export function WritingPage() {
  const { set } = useParams();
  return <Page key={set ?? ""} set={set} />;
}
function Page({ set }: { set?: string }) {
  const { state, content, words } = useLearner();
  const [slug, setSlug] = useState(() => (content.lessons.find((l) => l.slug === set) ?? currentLesson(content, state) ?? nextLesson(content, state) ?? content.lessons[0]).slug);
  const [tab, setTab] = useState(set === "story" ? "story" : "lesson");
  const [practice, setPractice] = useState<{ pool: Word[]; title: string; round: number } | null>(null);
  const lesson = content.lessons.find((l) => l.slug === slug)!;
  const studied = Object.keys(state.words).filter((id) => isStudied(state, id)).flatMap((id) => words.get(id) ?? []);
  const begin = (pool: Word[], title: string) => { setPractice({ pool, title, round: 0 }); window.scrollTo(0, 0); };
  if (practice) return <Session key={practice.round} pool={practice.pool} title={practice.title} again={() => setPractice({ ...practice, round: practice.round + 1 })} exit={() => setPractice(null)} />;
  return (
    <>
      <PageTitle title={t("Writing")}>{t("Read a full sentence from the lesson, then write it yourself.")}</PageTitle>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label={t("Writing")}><TabsTrigger value="lesson">{t("Lesson sentences")}</TabsTrigger><TabsTrigger value="story">{t("Short story")}</TabsTrigger><TabsTrigger value="mine">{t("My collection")} ({state.writings.length})</TabsTrigger></TabsList>
        <TabsContent value="lesson"><LessonSentences key={slug} lesson={lesson} choose={setSlug} studied={studied} begin={begin} /></TabsContent>
        <TabsContent value="story"><FreeWriting pool={studied.length >= 4 ? studied : lesson.words} seeCollection={() => setTab("mine")} /></TabsContent>
        <TabsContent value="mine"><Collection start={() => setTab("lesson")} /></TabsContent>
      </Tabs>
    </>
  );
}
function LessonSentences({ lesson, choose, studied, begin }: { lesson: Lesson; choose: (slug: string) => void; studied: Word[]; begin: (pool: Word[], title: string) => void }) {
  const { content, state } = useLearner();
  const [open, setOpen] = useState<string | null>(null);
  const started = new Set(studied.map((w) => w.id.split("--")[0]));
  const done = lesson.words.filter((w) => state.written.includes(w.id)).length;
  const first = lesson.words.find((w) => !state.written.includes(w.id)) ?? lesson.words[0];
  const after = (w: Word) => { const i = lesson.words.indexOf(w); return lesson.words[i + 1]?.id ?? null; };
  return (
    <>
      <div className="grid items-end gap-5 rounded-2xl bg-soft p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <label className="block max-w-xl"><span className="mb-1.5 block font-semibold">{t("Lesson")}</span>
          <Select id="lesson" value={lesson.slug} onChange={(e) => choose(e.target.value)} className="text-lg font-semibold">
            {started.size > 0 && <optgroup label={t("Lessons you've studied")}>{content.lessons.filter((l) => started.has(l.slug)).map((l) => <option key={l.slug} value={l.slug}>{l.level} {l.title}</option>)}</optgroup>}
            {LEVELS.map((lv) => { const list = content.lessons.filter((l) => l.level === lv && !started.has(l.slug)); return list.length > 0 && <optgroup key={lv} label={`${lv} ${t(LEVEL_NAMES[lv])}`}>{list.map((l) => <option key={l.slug} value={l.slug}>{l.level} {l.title}</option>)}</optgroup>; })}
          </Select></label>
        <div className="flex flex-wrap gap-2.5"><Button onClick={() => setOpen(first.id)}><PenLine aria-hidden />{t(done && done < lesson.words.length ? "Continue writing" : "Start writing")}</Button><Button variant="outline" onClick={() => begin(lesson.words, lesson.title)}>{t("Mixed practice")}</Button></div>
        <div className="flex items-center gap-3 lg:col-span-2"><Progress value={(done / lesson.words.length) * 100} label={t("Progress")} className="bg-line" /><span className="shrink-0 text-muted">{t("{n} of {total} written", { n: done, total: lesson.words.length })}</span></div>
      </div>
      <h2 className="mt-8 text-2xl font-bold">{lesson.title}</h2>
      <Khmer className="text-muted">{lesson.khmer}</Khmer>
      <ol className="mt-2">{lesson.words.map((w) => <SentenceRow key={w.id} word={w} open={open === w.id} setOpen={(on) => setOpen(on ? w.id : null)} next={() => setOpen(after(w))} last={!after(w)} />)}</ol>
      {studied.length > 0 && <div className="mt-8 flex flex-wrap items-center gap-4 rounded-2xl bg-soft p-5"><p className="flex-1 basis-60 text-lg">{t(studied.length === 1 ? "You have {n} learned word to write with." : "You have {n} learned words to write with.", { n: studied.length })}</p><Button variant="outline" onClick={() => begin(studied, t("My learned words"))}>{t("Practise my learned words")}</Button></div>}
    </>
  );
}
/** One full lesson sentence. It opens in place: write it from memory, check it, then write your own. */
export function SentenceRow({ word, open, setOpen, next, last }: { word: Word; open: boolean; setOpen: (open: boolean) => void; next: () => void; last: boolean }) {
  const { state } = useLearner();
  const act = useActions();
  const written = state.written.includes(word.id);
  const row = useRef<HTMLLIElement>(null);
  const [value, setValue] = useState("");
  const [peek, setPeek] = useState(false);
  const [looked, setLooked] = useState(false);
  const [result, setResult] = useState<boolean | null>(null);
  const [own, setOwn] = useState(false);
  const answer = plainExample(word.example);
  useEffect(() => {
    if (!open) { setValue(""); setPeek(false); setLooked(false); setResult(null); setOwn(false); return; }
    row.current?.scrollIntoView({ block: "center" });
    row.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
  }, [open]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    const ok = sameWords(value, answer);
    setResult(ok);
    if (!ok) { setLooked(true); return; } // the answer is on screen now
    act.written(word.id);
    // Copying while looking is good practice, but only writing from memory proves the word.
    if (!looked) act.word(word.id, { type: "review", correct: true });
  };
  const hidden = open && result === null && !peek;
  return (
    <li ref={row} className={cn("border-b border-line py-5 last:border-b-0", open && "my-3 rounded-2xl border-2 border-brand p-5 last:border-b-2 sm:p-6")}>
      <div className="flex items-start gap-3">
        <PlayButton id={`s:${word.id}`} text={answer} label={`${t("Listen")}: ${word.term}`} />
        <div className="min-w-0 flex-1">
          <p className="text-xl leading-snug sm:text-[22px]">{hidden ? <span className="text-muted">{answer.split(" ").map((w) => "_".repeat(Math.min(8, Math.max(2, w.replace(/\W/g, "").length)))).join(" ")}</span> : <Example text={word.example} />}</p>
          <p className="mt-1 text-lg"><Khmer>{word.exampleKhmer}</Khmer></p>
          <p className="mt-1 text-[15px] text-muted"><b>{speakable(word.term)}</b>: {word.definition}. <Khmer>{word.khmer}</Khmer></p>
        </div>
        {written && <span className="mt-2 inline-flex items-center gap-1.5 font-semibold text-good"><Check className="size-5" aria-hidden /><span className="max-sm:sr-only">{t("Written")}</span></span>}
        {!open && <Button variant={written ? "outline" : "soft"} size="sm" aria-label={`${t("Write it")}: ${word.term}`} onClick={() => setOpen(true)}><PenLine aria-hidden /><span className="max-sm:sr-only">{t("Write it")}</span></Button>}
      </div>
      {open && !own && (
        <form onSubmit={submit} className="mt-5">
          <label htmlFor="write" className="mb-1.5 block font-semibold">{t("Write the full sentence")}</label>
          <Input id="write" value={value} onChange={(e) => { setValue(e.target.value); setResult(null); }} autoComplete="off" autoCapitalize="sentences" spellCheck={false} className="text-xl" />
          {result !== null && <p role="status" className={cn("mt-3 rounded-xl px-4 py-3 text-lg", result ? "bg-good-soft font-semibold text-good" : "bg-saffron-soft")}>{result ? t("Correct") : <>{t("Almost. Fix the underlined words and check again.")}<br />{compareText(answer, value).map((w, n) => <span key={n}>{n > 0 && " "}{w.ok ? w.text : <b className="text-bad underline decoration-2 underline-offset-4">{w.text}</b>}</span>)}</>}</p>}
          <div className="mt-4 flex flex-wrap gap-2.5">
            {result ? <><Button onClick={next}>{t(last ? "Finish" : "Next sentence")}</Button><Button variant="outline" onClick={() => setOwn(true)}>{t("Write my own sentence")}</Button></>
              : <><Button type="submit" disabled={!value.trim() || result === false}>{t("Check")}</Button>{result === null && <Button variant="ghost" onClick={() => { setPeek(!peek); setLooked(true); }}>{t(peek ? "Hide the sentence" : "Show the sentence")}</Button>}<Button variant="ghost" onClick={() => setOpen(false)}>{t("Close")}</Button></>}
          </div>
        </form>
      )}
      {open && own && <div className="mt-6 border-t border-line pt-6"><OwnSentence word={word} next={next} onSave={() => undefined} /></div>}
    </li>
  );
}

/* ---------- Collection ---------- */
function Collection({ start }: { start: () => void }) {
  const { state, content, words } = useLearner();
  const act = useActions();
  const [filter, setFilter] = useState("");
  const lessonsOf = (w: Writing) => w.wordIds.map((id) => id.split("--")[0]);
  const slugs = new Set(state.writings.flatMap(lessonsOf));
  const list = state.writings.filter((w) => !filter || lessonsOf(w).includes(filter)).reverse();
  if (!state.writings.length) return <Empty title={t("Your collection is empty")} action={<Button onClick={start}>{t("Write a sentence")}</Button>}>{t("Sentences and stories you write yourself are saved here.")}</Empty>;
  const copy = async () => {
    try { await navigator.clipboard.writeText([...list].reverse().map((w) => (w.topic ? `${w.topic}\n${w.text}` : w.text)).join("\n\n")); toast(t("Copied")); }
    catch { toast(t("Copying is blocked here. Select the text and copy it yourself."), "error"); }
  };
  return (
    <section aria-labelledby="mine">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2 id="mine" className="text-2xl font-bold">{t("My collection")} ({list.length})</h2>
        <div className="flex flex-wrap gap-2.5">{slugs.size > 1 && <Select id="filter" aria-label={t("Show writing from")} value={filter} onChange={(e) => setFilter(e.target.value)} className="w-auto max-w-60"><option value="">{t("All lessons")}</option>{content.lessons.filter((l) => slugs.has(l.slug)).map((l) => <option key={l.slug} value={l.slug}>{l.title}</option>)}</Select>}<Button variant="outline" size="sm" onClick={copy}>{t("Copy all")}</Button></div>
      </div>
      <ul className="space-y-4">
        {list.map((w) => (
          <li key={w.id} className="flex items-start gap-1">
            <div className="min-w-0 flex-1">
              <div className="bubble-a bg-lotus px-5 py-4 text-lotus-ink">{w.topic && <p className="mb-1 font-bold">{t(w.topic)}</p>}<p className="whitespace-pre-wrap text-lg [overflow-wrap:anywhere]">{w.text}</p></div>
              <p className="mt-1.5 text-[15px] text-muted">{new Date(w.at).toLocaleDateString(getLang() === "km" ? "km-KH-u-nu-latn" : "en-GB", { day: "numeric", month: "short" })}{w.wordIds.length > 0 && <>, {t("using")} <b>{w.wordIds.flatMap((id) => words.get(id)?.term ?? []).join(", ")}</b></>}</p>
            </div>
            <PlayButton id={`w:${w.id}`} text={w.text.split(/(?<=[.?!])\s+/)} label={t("Listen")} variant="ghost" />
            <Dialog><DialogTrigger asChild><Button variant="ghost" size="icon" aria-label={t("Delete")}><Trash2 aria-hidden /></Button></DialogTrigger>
              <DialogContent title={t("Delete this writing?")} description={w.text.slice(0, 120)}><div className="mt-6 flex flex-wrap gap-2.5"><DialogClose asChild><Button variant="danger" onClick={() => act.removeWriting(w.id)}>{t("Delete")}</Button></DialogClose><DialogClose asChild><Button variant="outline">{t("Keep it")}</Button></DialogClose></div></DialogContent></Dialog>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Mixed practice ---------- */
const BackButton = ({ onClick }: { onClick: () => void }) => <Button variant="ghost" className="-ml-4 mb-2 text-brand" onClick={onClick}><ArrowLeft aria-hidden />{t("Back to the sentences")}</Button>;
function Session({ pool, title, again, exit }: { pool: Word[]; title: string; again: () => void; exit: () => void }) {
  const { state } = useLearner();
  const [tasks] = useState(() => buildWriting(pool, state));
  const [i, setI] = useState(0);
  const [saved, setSaved] = useState(0);
  const task = tasks[i];
  if (!task) return (
    <div className="mx-auto max-w-3xl"><PageTitle title={t("Practice finished")}>{title}</PageTitle>
      <p className="mb-6 text-lg">{saved ? t(saved === 1 ? "You added {n} sentence to your collection." : "You added {n} sentences to your collection.", { n: saved }) : t("Next time, save a sentence of your own to start your collection.")}</p>
      <div className="flex flex-wrap gap-2.5"><Button onClick={exit}>{t("Back to the sentences")}</Button><Button variant="outline" onClick={again}><RotateCcw aria-hidden />{t("Practise again")}</Button></div>
    </div>
  );
  const next = () => setI(i + 1);
  return (
    <div className="mx-auto max-w-3xl">
      <BackButton onClick={exit} />
      <PageTitle title={title} />
      <div className="mb-8 flex items-center gap-4"><Progress value={(i / tasks.length) * 100} label={t("Progress")} /><span className="shrink-0 tabular-nums text-muted">{t("{n} of {total}", { n: i + 1, total: tasks.length })}</span></div>
      {task.kind === "build" ? <Build key={i} task={task} next={next} /> : task.kind === "dictation" ? <Dictation key={i} task={task} next={next} /> : <OwnSentence key={i} word={task.word} next={next} onSave={() => setSaved((n) => n + 1)} />}
    </div>
  );
}
const Heading = ({ children }: { children: ReactNode }) => <h2 className="mb-5 text-[28px] font-bold leading-tight">{children}</h2>;
const Clue = ({ word }: { word: Word }) => <p className="mb-5 text-muted"><b className="text-ink">{word.term}</b>: {word.definition}. <Khmer>{word.khmer}</Khmer></p>;
function Outcome({ good, title, children, next }: { good: boolean; title: string; children: ReactNode; next: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return <div className={cn("mt-6 rounded-2xl p-5 sm:p-6", good ? "bg-good-soft" : "bg-saffron-soft")}><p role="status" className={cn("flex items-center gap-2 text-xl font-bold", good && "text-good")}>{good && <Check aria-hidden />}{title}</p>{children}<div className="mt-4"><Button ref={ref} onClick={next}>{t("Continue")}</Button></div></div>;
}
function Build({ task, next }: { task: Extract<Task, { kind: "build" }>; next: () => void }) {
  const act = useActions();
  const [picked, setPicked] = useState<number[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const mark = plainExample(task.word.example).match(/[.?!]$/)?.[0] ?? "";
  const check = () => {
    const ok = sameWords(picked.map((n) => task.tiles[n]).join(" "), sentenceTiles(task.word.example).join(" "));
    setResult(ok);
    if (ok) act.word(task.word.id, { type: "review", correct: true });
  };
  const tile = "bubble-a min-h-12 px-4 py-2 text-xl transition-colors";
  return (
    <section>
      <Heading>{t("Put the words in order")}</Heading>
      <Clue word={task.word} />
      <div aria-label={t("Your answer")} role="group" className="flex min-h-24 flex-wrap content-start items-center gap-2 rounded-2xl border-2 border-dashed border-line p-4">
        {picked.map((n) => <button key={n} type="button" disabled={result !== null} onClick={() => setPicked(picked.filter((x) => x !== n))} className={cn(tile, "bg-saffron text-saffron-ink")}>{task.tiles[n]}</button>)}
        {picked.length === task.tiles.length && <span className="text-2xl font-bold">{mark}</span>}
        {!picked.length && <span className="text-muted">{t("Press the words below. Press one here to take it back.")}</span>}
      </div>
      <div className="mt-4 flex min-h-14 flex-wrap gap-2">{task.tiles.map((x, n) => !picked.includes(n) && <button key={n} type="button" onClick={() => setPicked([...picked, n])} className={cn(tile, "bg-lotus text-lotus-ink hover:bg-lotus/75")}>{x}</button>)}</div>
      {result === null ? <Button className="mt-4" disabled={picked.length !== task.tiles.length} onClick={check}>{t("Check")}</Button>
        : <Outcome good={result} title={t(result ? "Correct" : "Compare it with the lesson sentence")} next={next}><p className="mt-2 flex items-center gap-2 text-xl">{task.answer}<PlayButton id="build" text={task.answer} label={t("Listen")} variant="ghost" /></p><Khmer>{task.word.exampleKhmer}</Khmer></Outcome>}
    </section>
  );
}
function Dictation({ task, next }: { task: Extract<Task, { kind: "dictation" }>; next: () => void }) {
  const act = useActions();
  const [value, setValue] = useState("");
  const [done, setDone] = useState(false);
  const ok = sameWords(value, task.answer);
  const submit = (e: FormEvent) => { e.preventDefault(); if (!value.trim() || done) return; setDone(true); if (ok) act.word(task.word.id, { type: "review", correct: true }); };
  return (
    <section>
      <Heading>{t("Listen and type the sentence")}</Heading>
      <div className="mb-5 flex flex-wrap gap-2"><PlayButton id="dict" text={task.answer} label={t("Play")} variant="accent" showLabel /><PlayButton id="dict" slow text={task.answer} label={t("Play slowly")} variant="outline" showLabel /></div>
      <form onSubmit={submit}>
        <Input id="dictation" aria-label={t("Your answer")} value={value} readOnly={done} onChange={(e) => setValue(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} className="text-xl" />
        {!done && <div className="mt-4 flex flex-wrap gap-2.5"><Button type="submit" disabled={!value.trim()}>{t("Check")}</Button><Button variant="ghost" onClick={next}>{t("I can't listen now")}</Button></div>}
      </form>
      {done && <Outcome good={ok} title={t(ok ? "Correct" : "Almost. The underlined words were different.")} next={next}><p className="mt-2 text-xl leading-relaxed">{compareText(task.answer, value).map((w, n) => <span key={n}>{n > 0 && " "}{w.ok ? w.text : <b className="text-bad underline decoration-2 underline-offset-4">{w.text}</b>}</span>)}</p><Khmer>{task.word.exampleKhmer}</Khmer></Outcome>}
    </section>
  );
}
/** Shows what the checker found. It advises; the learner decides whether to change or keep the text. */
function Report({ check, single }: { check: WritingCheck; single?: boolean }) {
  return (
    <div role="status" className={cn("mt-5 rounded-2xl p-5", check.missing.length || check.tips.length ? "bg-saffron-soft" : "bg-good-soft")}>
      <ul className="space-y-1.5 text-lg">
        {check.used.length > 0 && <li className="flex gap-2"><Check className="mt-1 size-5 shrink-0 text-good" aria-hidden /><span>{t("You used:")} <b>{check.used.map((w) => w.term).join(", ")}</b></span></li>}
        {check.missing.length > 0 && <li className="flex gap-2"><X className="mt-1 size-5 shrink-0 text-bad" aria-hidden /><span>{t(single ? "We couldn't find this in your sentence:" : "Not used yet:")} <b>{check.missing.map((w) => w.term).join(", ")}</b></span></li>}
        {check.tips.map((x) => <li key={x} className="flex gap-2"><PenLine className="mt-1 size-5 shrink-0" aria-hidden /><span>{t(x)}</span></li>)}
      </ul>
      <p className="mt-3 text-[15px] text-muted">{t("A quick automatic check. It finds some common mistakes, but not all of them.")}</p>
    </div>
  );
}
function OwnSentence({ word, next, onSave }: { word: Word; next: () => void; onSave: () => void }) {
  const act = useActions();
  const [text, setText] = useState("");
  const [check, setCheck] = useState<WritingCheck | null>(null);
  const clean = !!check && !check.missing.length && !check.tips.length;
  const save = () => {
    const used = checkWriting(text, [word], 4).used;
    act.write({ kind: "sentence", text: text.trim(), wordIds: [word.id] });
    if (used.length) act.word(word.id, { type: "review", correct: true });
    onSave(); toast(t("Saved to your collection")); next();
  };
  return (
    <section>
      <Heading>{t('Write a true sentence with "{word}"', { word: speakable(word.term) })}</Heading>
      <Clue word={word} />
      <details className="mb-4"><summary className="min-h-11 cursor-pointer py-2 font-semibold text-brand">{t("Show an example")}</summary><p className="bubble-a mt-1 inline-block bg-lotus px-5 py-3 text-lg text-lotus-ink">{plainExample(word.example)}</p></details>
      <label htmlFor="own" className="mb-1.5 block font-semibold">{t("Your sentence")}</label>
      <Textarea id="own" value={text} maxLength={400} onChange={(e) => { setText(e.target.value); setCheck(null); }} className="min-h-24 text-xl" />
      {check && <Report check={check} single />}
      <div className="mt-4 flex flex-wrap gap-2.5">{!check ? <Button disabled={!text.trim()} onClick={() => setCheck(checkWriting(text, [word], 4))}>{t("Check my sentence")}</Button> : <Button onClick={save}>{t(clean ? "Save to my collection" : "Save it as it is")}</Button>}<Button variant="ghost" onClick={next}>{t("Skip")}</Button></div>
    </section>
  );
}

/* ---------- Short story ---------- */
const StoryHead = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => <header className="mb-6 flex flex-wrap items-start justify-between gap-4"><div className="max-w-xl"><h2 className="text-3xl font-extrabold leading-tight">{title}</h2><div className="mt-2 text-lg text-muted">{children}</div></div>{action}</header>;
type Draft = { text: string; ids: string[]; topic: number };
const DRAFT = "speakwell.draft";
function FreeWriting({ pool, seeCollection }: { pool: Word[]; seeCollection: () => void }) {
  const { words } = useLearner();
  const act = useActions();
  const pick = (not: string[] = []) => { const fresh = pool.filter((w) => !not.includes(w.id)); return shuffle(fresh.length >= 4 ? fresh : pool).slice(0, 4).map((w) => w.id); };
  const [draft, setDraft] = useState<Draft>(() => { const d = storage.get<Draft>(DRAFT); return d && Array.isArray(d.ids) && d.ids.length && typeof d.text === "string" && WRITING_TOPICS[d.topic] ? d : { text: "", ids: pick(), topic: Math.floor(Math.random() * WRITING_TOPICS.length) }; });
  const [check, setCheck] = useState<WritingCheck | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (!saved) storage.set(DRAFT, draft); }, [draft, saved]);
  const targets = draft.ids.flatMap((id) => words.get(id) ?? []);
  const live = checkWriting(draft.text, targets, 20);
  const n = draft.text.trim().split(/\s+/).filter(Boolean).length;
  const topic = WRITING_TOPICS[draft.topic];
  const save = () => {
    act.write({ kind: "story", text: draft.text.trim(), wordIds: live.used.map((w) => w.id), topic });
    for (const w of live.used) act.word(w.id, { type: "review", correct: true });
    storage.remove(DRAFT); setSaved(true);
  };
  const fresh = () => { setSaved(false); setCheck(null); setDraft({ text: "", ids: pick(draft.ids), topic: (draft.topic + 1) % WRITING_TOPICS.length }); };
  if (saved) return (
    <div className="max-w-3xl"><StoryHead title={t("Saved to your collection")}>{t("Now read it aloud. Then try to tell the story without looking.")}</StoryHead>
      <div className="flex items-start gap-2"><p className="bubble-a flex-1 whitespace-pre-wrap bg-lotus px-6 py-5 text-xl leading-relaxed text-lotus-ink [overflow-wrap:anywhere]">{draft.text.trim()}</p><PlayButton id="story" text={draft.text.trim().split(/(?<=[.?!])\s+/)} label={t("Listen")} /></div>
      <div className="mt-6 flex flex-wrap gap-2.5"><Button onClick={fresh}>{t("Write another")}</Button><Button variant="outline" onClick={seeCollection}>{t("See my collection")}</Button></div>
    </div>
  );
  return (
    <div className="max-w-3xl">
      <StoryHead title={t(topic)} action={<Button variant="outline" onClick={() => { setDraft({ ...draft, topic: (draft.topic + 1) % WRITING_TOPICS.length }); }}>{t("Another topic")}</Button>}>{getLang() === "km" && <p lang="en">{topic}</p>}{t("Write three to five sentences. Try to use these words.")}</StoryHead>
      <div className="mb-5 flex flex-wrap items-center gap-2">{targets.map((w) => { const on = live.used.includes(w); return <span key={w.id} title={w.definition} className={cn("bubble-a inline-flex items-center gap-1.5 px-4 py-2 font-semibold", on ? "bg-good-soft text-good" : "bg-lotus text-lotus-ink")}>{on && <Check className="size-4" aria-label={t("used")} />}{speakable(w.term)} <Khmer className="font-normal">{w.khmer}</Khmer></span>; })}{pool.length > 4 && <Button variant="ghost" size="sm" onClick={() => { setDraft({ ...draft, ids: pick(draft.ids) }); setCheck(null); }}><RotateCcw aria-hidden />{t("Change words")}</Button>}</div>
      <label htmlFor="story" className="mb-1.5 block font-semibold">{t("Your story")}</label>
      <Textarea id="story" value={draft.text} maxLength={3000} onChange={(e) => { setDraft({ ...draft, text: e.target.value }); setCheck(null); }} className="min-h-56 text-xl leading-relaxed" />
      <p className="mt-1.5 text-muted">{t(n === 1 ? "{n} word" : "{n} words", { n })}. {t("Your draft is kept if you leave.")}</p>
      {check && <Report check={check} />}
      <div className="mt-4 flex flex-wrap gap-2.5">{!check ? <Button size="lg" disabled={!n} onClick={() => setCheck(live)}>{t("Check my story")}</Button> : <Button size="lg" onClick={save}>{t(check.missing.length || check.tips.length ? "Save it as it is" : "Save to my collection")}</Button>}</div>
    </div>
  );
}
