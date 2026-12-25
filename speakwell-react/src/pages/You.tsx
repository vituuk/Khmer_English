import { Backup } from "@/components/Backup";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Award, Check } from "lucide-react";
import { badges, thisWeek, INTERVALS, isDue, LEVELS, localDay, type Settings, type Word, wasActive } from "@/shared";
import { Card, Input, Progress, Select, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { Empty, LEVEL_NAMES, PageTitle, PlayButton, WordRow } from "@/components/shared";
import { learnedIn, useActions, useLearner } from "@/lib/store";
import { getLang, t } from "@/lib/i18n";
import { useInstall } from "@/lib/install";
import { cn, percent } from "@/lib/utils";

export function Favorites() {
  const { state, words } = useLearner();
  const list = Object.keys(state.words).filter((id) => state.words[id].favorite).flatMap((id) => words.get(id) ?? []);
  return (
    <>
      <PageTitle title={t("Favourite words")} action={list.length > 0 && <Button asChild><Link to="/flashcards/favorites">{t("Practise with cards")}</Link></Button>} />
      {list.length ? <ul>{list.map((w) => <WordRow key={w.id} word={w} />)}</ul> : <Empty title={t("Save the words you like")} action={<Button asChild><Link to="/categories">{t("Browse topics")}</Link></Button>}>{t("Press the star next to any word and it will wait for you here.")}</Empty>}
    </>
  );
}
export function Review() {
  const { state, words } = useLearner();
  const pick = (test: (id: string) => boolean) => Object.keys(state.words).filter(test).flatMap((id) => words.get(id) ?? []);
  const lists: [key: string, name: string, list: Word[], empty: string][] = [
    ["review", t("Due now"), pick((id) => isDue(state.words[id])), t("Nothing is due. Learned words come back after 3, 7, 14 and 30 days, just before you'd forget them.")],
    ["difficult", t("Difficult"), pick((id) => state.words[id].difficult), t("Press the warning triangle on a word to add it here. Words you miss twice are added for you.")],
    ["favorites", t("Favourites"), pick((id) => state.words[id].favorite), t("Press the star next to any word and it will wait for you here.")],
    ["mistakes", t("Past mistakes"), pick((id) => state.words[id].wrong > 0).sort((a, b) => state.words[b.id].wrong - state.words[a.id].wrong), t("Words you get wrong in a quiz are listed here, most missed first.")],
  ];
  return (
    <>
      <PageTitle title={t("Review")}>{t("Short, regular reviews are how words stay with you.")}</PageTitle>
      <Tabs defaultValue={lists[0][2].length || !lists[1][2].length ? "review" : "difficult"}>
        <TabsList aria-label={t("Review lists")}>{lists.map(([k, name, l]) => <TabsTrigger key={k} value={k}>{name} ({l.length})</TabsTrigger>)}</TabsList>
        {lists.map(([k, name, list, empty]) => (
          <TabsContent key={k} value={k}>
            {list.length ? <><div className="mb-2 flex flex-wrap gap-2.5"><Button asChild><Link to={`/quiz/${k}`}>{t("Quiz me on these")}</Link></Button><Button asChild variant="outline"><Link to={`/flashcards/${k}`}>{t("Flashcards")}</Link></Button></div>
              <ul>{list.map((w) => <WordRow key={w.id} word={w} extra={state.words[w.id].wrong > 0 && <span className="text-[15px] text-muted">{t(state.words[w.id].wrong === 1 ? "Missed {n} time" : "Missed {n} times", { n: state.words[w.id].wrong })}</span>} />)}</ul></>
              : <Empty title={t("Nothing here yet")}>{empty}</Empty>}
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}
export function ProgressPage() {
  const { content, state, words, streak } = useLearner();
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return { d, a: state.activity[localDay(d)] ?? { words: 0, quizzes: 0, speaking: 0 } }; });
  const max = Math.max(state.settings.dailyGoal, ...days.map((x) => x.a.words));
  const week = thisWeek(state), medals = badges(state);
  const all = [...words.values()];
  const learned = learnedIn(state, all);
  const boxes = INTERVALS.slice(1).map((n, i) => [n, Object.entries(state.words).filter(([id, p]) => words.has(id) && p.box === i + 1).length] as const);
  const title = (slug: string | null) => content.lessons.find((l) => l.slug === slug)?.title ?? t("Mixed review");
  const date = (iso: string) => new Date(iso).toLocaleDateString(getLang() === "km" ? "km-KH-u-nu-latn" : "en-GB", { day: "numeric", month: "short" });
  return (
    <>
      <PageTitle title={learned ? t("{n} expressions learned", { n: learned }) : t("Your progress starts here")}>{streak ? t("You're on a {n}-day streak.", { n: streak }) : t("Learn a word, take a quiz or speak once to start a streak.")}</PageTitle>
      <section aria-labelledby="days" className="rounded-2xl border border-line p-5 sm:p-6">
        <h2 id="days" className="text-xl font-bold">{t("Words learned each day")}</h2>
        <ol className="relative mt-8 flex h-48 items-end gap-1.5 sm:gap-3">
          {days.map(({ d, a }) => (
            <li key={+d} className="flex h-full flex-1 flex-col justify-end text-center text-[13px]">
              <span className="sr-only">{d.toLocaleDateString("en-GB")}: {t("{n} words", { n: a.words })}</span>
              {a.words > 0 && <span aria-hidden className="font-bold tabular-nums">{a.words}</span>}
              <span aria-hidden className={a.words ? "mt-1 rounded-t-md bg-brand" : "rounded-t-md bg-lotus"} style={{ height: a.words ? `${(a.words / max) * 78}%` : 4 }} />
              <span aria-hidden className="mt-1.5 text-muted">{d.getDate()}</span>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="week" className="mt-6 rounded-2xl border border-line p-5 sm:p-6"><h2 id="week" className="text-xl font-bold">{t("This week")}</h2><p className="mb-4 text-muted">{t("{n} of 5 days. Five days a week is a strong habit.", { n: Math.min(5, week.filter((d) => d.done).length) })}</p><ol className="grid grid-cols-7 gap-1.5">{week.map((d) => <li key={+d.date} className={cn("flex min-h-16 flex-col items-center justify-center rounded-xl text-[15px] font-semibold", d.done ? "bg-good-soft text-good" : "bg-soft text-muted", d.today && "ring-2 ring-brand")}>{d.date.toLocaleDateString(getLang() === "km" ? "km-KH" : "en-GB", { weekday: "narrow" })}{d.done ? <Check className="size-5" aria-label={t("Studied")} /> : <span className="h-5" />}</li>)}</ol></section>
      <section aria-labelledby="badges" className="mt-6 rounded-2xl border border-line p-5 sm:p-6"><h2 id="badges" className="text-xl font-bold">{t("Badges")}</h2><p className="mb-4 text-muted">{t("{n} of {total} earned", { n: medals.filter((b) => b.now >= b.goal).length, total: medals.length })}</p><ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">{medals.map((b) => { const ok = b.now >= b.goal; return <li key={b.id} className="flex items-center gap-3"><span className={cn("bubble-a grid size-12 shrink-0 place-items-center", ok ? "bg-saffron text-saffron-ink" : "bg-soft text-muted")}><Award className="size-6" aria-hidden /></span><span className="min-w-0 flex-1"><b className={cn(!ok && "text-muted")}>{t(b.name)}</b>{ok ? <span className="block text-sm text-good">{t("Earned")}</span> : <span className="mt-1.5 flex items-center gap-2"><Progress value={(b.now / b.goal) * 100} label={t(b.name)} className="h-1.5" /><span className="shrink-0 text-sm tabular-nums text-muted">{b.now}/{b.goal}</span></span>}</span></li>; })}</ul></section>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card><h2 className="mb-4 text-xl font-bold">{t("By level")}</h2><ul className="space-y-4">{LEVELS.map((lv) => { const ws = all.filter((w) => w.level === lv); const n = learnedIn(state, ws); return <li key={lv}><div className="mb-1.5 flex justify-between"><b>{lv} {t(LEVEL_NAMES[lv])}</b><span className="tabular-nums text-muted">{t("{n} of {total}", { n, total: ws.length })}</span></div><Progress value={percent(n, ws.length)} label={`${lv} ${t("Progress")}`} /></li>; })}</ul></Card>
        <Card><h2 className="text-xl font-bold">{t("Memory strength")}</h2><p className="mb-4 text-muted">{t("Each correct review moves a word to a longer wait.")}</p><ul className="space-y-3">{boxes.map(([n, count]) => <li key={n} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3"><span>{n === 1 ? t("Every day") : t("Every {n} days", { n })}</span><span className="h-5 rounded-md bg-saffron" style={{ width: `${count ? Math.max(3, (count / Math.max(...boxes.map((b) => b[1]))) * 100) : 0}%` }} /><b className="text-right tabular-nums">{count}</b></li>)}</ul></Card>
        <Card><h2 className="mb-2 text-xl font-bold">{t("Recent quizzes")}</h2>{state.quizzes.length ? <ul>{state.quizzes.slice(-6).reverse().map((q) => <li key={q.at} className="flex justify-between gap-4 border-b border-line py-3 last:border-0"><span>{title(q.lesson)}<br /><span className="text-sm text-muted">{date(q.at)}</span></span><b className="tabular-nums">{q.score}/{q.total}</b></li>)}</ul> : <p className="text-muted">{t("Your scores appear here.")}{" "}<Link to="/quiz" className="font-semibold text-brand underline">{t("Take a quiz")}</Link></p>}</Card>
        <Card><h2 className="mb-2 text-xl font-bold">{t("Recent speaking")}</h2>{state.speaking.length ? <ul>{state.speaking.slice(-4).reverse().map((s) => <li key={s.at} className="border-b border-line py-3 last:border-0"><div className="flex justify-between gap-4"><b>{s.question}</b><b className="tabular-nums">{s.score}</b></div><p className="line-clamp-2 text-muted">{s.answer}</p></li>)}</ul> : <p className="text-muted">{t("Your answers appear here.")}{" "}<Link to="/speaking" className="font-semibold text-brand underline">{t("Start speaking")}</Link></p>}</Card>
      </div>
    </>
  );
}
export function Profile() {
  const { state, settings, streak, words } = useLearner();
  const act = useActions();
  const [name, setName] = useState(settings.name);
  return (
    <div className="max-w-2xl">
      <PageTitle title={settings.name || t("Your profile")}>{t("Your progress is saved in this browser.")}</PageTitle>
      <form className="mb-8 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); act.settings({ name: name.trim() }); toast(t("Name saved")); }}>
        <label className="flex-1 basis-60"><span className="mb-1.5 block font-semibold">{t("Name")}</span><Input id="name" value={name} maxLength={60} autoComplete="given-name" onChange={(e) => setName(e.target.value)} /></label><Button type="submit" disabled={name.trim() === settings.name}>{t("Save name")}</Button>
      </form>
      <dl className="mb-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
        {[[t("Level"), `${settings.level} ${t(LEVEL_NAMES[settings.level])}`], [t("Learned"), t("{n} expressions", { n: learnedIn(state, [...words.values()]) })], [t("Streak"), t(streak === 1 ? "{n} day" : "{n} days", { n: streak })], [t("Days studied"), String(Object.values(state.activity).filter(wasActive).length)]].map(([k, v]) => <div key={k} className="bg-surface p-5"><dt className="text-muted">{k}</dt><dd className="text-xl font-bold">{v}</dd></div>)}
      </dl>
    </div>
  );
}
const Line = ({ label, hint, id, children }: { label: string; hint?: string; id: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-line py-5"><div className="flex-1 basis-60"><label htmlFor={id} className="text-lg font-semibold">{label}</label>{hint && <p className="text-muted">{hint}</p>}</div><div className="flex w-full items-center gap-2 sm:w-64 sm:justify-end">{children}</div></div>
);
export function SettingsPage() {
  const { settings } = useLearner();
  const install = useInstall();
  const act = useActions();
  const set = <K extends keyof Settings>(k: K) => (v: Settings[K]) => act.settings({ [k]: v });
  return (
    <div className="max-w-3xl">
      <PageTitle title={t("Settings")} action={<Button asChild variant="outline"><Link to="/profile">{t("Profile")}</Link></Button>} />
      <Line id="language" label={t("Language")} hint={t("Menus, buttons and usage notes.")}><Select id="language" value={settings.language} onChange={(e) => set("language")(e.target.value as Settings["language"])}><option value="en">English</option><option value="km" lang="km">ភាសាខ្មែរ</option></Select></Line>
      <Line id="level" label={t("My level")} hint={t("Sets your daily words and next lesson.")}><Select id="level" value={settings.level} onChange={(e) => set("level")(e.target.value as Settings["level"])}>{LEVELS.map((l) => <option key={l} value={l}>{l} {t(LEVEL_NAMES[l])}</option>)}</Select></Line>
      <Line id="goal" label={t("Daily goal")}><Select id="goal" value={settings.dailyGoal} onChange={(e) => set("dailyGoal")(+e.target.value)}>{[5, 10, 15, 20, 30].map((n) => <option key={n} value={n}>{t("{n} words", { n })}</option>)}</Select></Line>
      <Line id="accent" label={t("Accent")} hint={t("Written pronunciation is always British.")}><Select id="accent" value={settings.accent} onChange={(e) => set("accent")(e.target.value as Settings["accent"])}><option value="en-GB">{t("British")}</option><option value="en-US">{t("American")}</option></Select></Line>
      <Line id="rate" label={t("Speaking speed")}><Select id="rate" value={settings.rate} onChange={(e) => set("rate")(+e.target.value)}><option value={0.7}>{t("Slow")}</option><option value={0.9}>{t("Relaxed")}</option><option value={1}>{t("Normal")}</option><option value={1.15}>{t("Fast")}</option></Select><PlayButton id="test" text="Hi! This is how I sound." label={t("Test the voice")} /></Line>
      <Line id="khmer" label={t("Khmer translations")} hint={t("Turn off for a challenge. Flashcards always show them.")}><Switch id="khmer" checked={settings.showKhmer} onCheckedChange={set("showKhmer")} /></Line>
      <Line id="theme" label={t("Appearance")}><Select id="theme" value={settings.theme} onChange={(e) => set("theme")(e.target.value as Settings["theme"])}><option value="system">{t("Match my device")}</option><option value="light">{t("Light")}</option><option value="dark">{t("Dark")}</option></Select></Line>
      {install && <Line id="install" label={t("Install on this device")} hint={t("Opens like an app. Lessons work offline.")}><Button id="install" variant="outline" onClick={install}>{t("Install")}</Button></Line>}
      <Backup />
      <div className="py-6">
        <Dialog><DialogTrigger asChild><Button variant="danger">{t("Reset my progress")}</Button></DialogTrigger>
          <DialogContent title={t("Reset your progress?")} description={t("This deletes your learned words, favourites, quiz scores, speaking history and saved writing. Your settings stay. You can't undo it.")}>
            <div className="mt-6 flex flex-wrap gap-2.5"><DialogClose asChild><Button variant="danger" onClick={() => { act.reset(); toast(t("Progress reset")); }}>{t("Reset my progress")}</Button></DialogClose><DialogClose asChild><Button variant="outline">{t("Keep it")}</Button></DialogClose></div>
          </DialogContent></Dialog>
      </div>
    </div>
  );
}
