import { Mic, Send, Square } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { basicFeedback, overall, SCENES, scriptedLine, wordsUsed, type Scene, type Turn } from "@/shared";
import { Badge, Input } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { Khmer, PageTitle, PlayButton } from "@/components/shared";
import { getLang, t } from "@/lib/i18n";
import { canRecognise, speak, useMicrophone } from "@/lib/speech";
import { useActions, useLearner } from "@/lib/store";
import { cn } from "@/lib/utils";
import { NotFound } from "./NotFound";

export const RolePlayHub = () => (
  <>
    <PageTitle title={t("Role-play")}>{t("Practise whole conversations, one reply at a time.")}</PageTitle>
    <ul className="grid gap-4 sm:grid-cols-2">
      {SCENES.map((s) => (
        <li key={s.id}><Link to={`/role-play/${s.id}`} className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-brand">
          <span className="flex items-start justify-between gap-3"><span><b className="text-xl leading-snug group-hover:text-brand">{s.title}</b><br /><Khmer className="text-[15px] text-muted">{s.khmer}</Khmer></span><Badge tone="level">{s.level}</Badge></span>
          <span className="bubble-a mt-4 self-start bg-lotus px-4 py-2.5 text-lotus-ink">{s.lines[0]}</span>
        </Link></li>
      ))}
    </ul>
  </>
);
export function RolePlay() {
  const { id } = useParams();
  const [round, setRound] = useState(0);
  const scene = SCENES.find((s) => s.id === id);
  return scene ? <Play key={`${id}:${round}`} scene={scene} again={() => setRound(round + 1)} /> : <NotFound />;
}
function Play({ scene, again }: { scene: Scene; again: () => void }) {
  const { settings, content } = useLearner();
  const act = useActions();
  const lesson = content.lessons.find((l) => l.slug === scene.lesson)!;
  const mic = useMicrophone(settings.accent);
  const [turns, setTurns] = useState<Turn[]>([{ who: "partner", text: scene.lines[0] }]);
  const [value, setValue] = useState("");
  const [hint, setHint] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const said = turns.filter((x) => x.who === "learner");
  const done = said.length >= scene.lines.length;
  useEffect(() => { if (mic.text) setValue(mic.text); }, [mic.text]);
  useEffect(() => { if (turns.length > 1) end.current?.scrollIntoView({ block: "nearest" }); }, [turns.length, done]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = value.trim();
    if (!text) return;
    mic.stop();
    const mine: Turn[] = [...turns, { who: "learner", text }];
    const count = said.length + 1;
    const line = scriptedLine(scene, count);
    setTurns([...mine, { who: "partner", text: line }]);
    setValue(""); setHint(false);
    void speak(`rp:${mine.length}`, line, settings);
    if (count < scene.lines.length) return;
    const answer = mine.filter((x) => x.who === "learner").map((x) => x.text).join(" ").slice(0, 3000);
    act.speaking({ lesson: lesson.slug, question: `Role-play: ${scene.title}`, answer, score: overall(basicFeedback(answer, lesson.words)) });
    for (const w of wordsUsed(answer, lesson.words)) act.word(w.id, { type: "review", correct: true });
  };
  const all = said.map((x) => x.text).join(" ");
  const f = done ? basicFeedback(all, lesson.words) : null;
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle back={{ to: "/role-play", label: t("All role-plays") }} title={scene.title}><p>{getLang() === "km" ? scene.settingKhmer : scene.setting}</p></PageTitle>
      <div className="mb-6 flex flex-wrap items-center gap-x-8 gap-y-3 rounded-2xl bg-soft p-5">
        <p className="flex-1 basis-60 text-lg"><b>{t("Your goal:")}</b> {getLang() === "km" ? scene.goalKhmer : scene.goal}</p>
      </div>
      <ol aria-live="polite" className="krama flex min-h-72 flex-col gap-3 rounded-3xl bg-field p-5 sm:p-8">
        {turns.map((x, i) => (
          <li key={i} className={cn("flex max-w-[92%] items-end gap-2", x.who === "learner" ? "self-end" : "self-start")}>
            <p className={cn("px-5 py-3 text-lg leading-snug sm:text-xl", x.who === "partner" ? "bubble-a bg-white text-[#2a1521]" : "bubble-b bg-saffron text-saffron-ink")}><span className="sr-only">{t(x.who === "partner" ? "Partner" : "You")}: </span>{x.text}</p>
            {x.who === "partner" && <PlayButton id={`rp:${i}`} text={x.text} label={t("Listen")} variant="ghost" className="text-field-ink hover:bg-field-soft" />}
          </li>
        ))}
      </ol>
      {!done ? (
        <>
          <form onSubmit={send} className="mt-4 flex gap-2.5">
            {canRecognise() && <Button size="icon" variant="accent" className={cn("size-12 rounded-full", mic.active && "recording")} aria-label={t(mic.active ? "Stop recording" : "Record your answer")} onClick={mic.active ? mic.stop : () => { setValue(""); mic.start(); }}>{mic.active ? <Square aria-hidden /> : <Mic aria-hidden />}</Button>}
            <Input id="reply" aria-label={t("Your reply")} value={value} maxLength={600} readOnly={mic.active} autoComplete="off" onChange={(e) => setValue(e.target.value)} placeholder={t("Speak or type your reply")} className="min-h-12 flex-1 text-lg" />
            <Button type="submit" size="icon" className="size-12" aria-label={t("Send")} disabled={!value.trim()}><Send aria-hidden /></Button>
          </form>
          {mic.error && <p role="alert" className="mt-2 text-bad">{t(mic.error)}</p>}
          <div className="mt-3 flex min-h-11 flex-wrap items-center gap-3">{hint ? <p className="text-lg"><b>{t("Try:")}</b> {scene.hints[said.length]}</p> : <Button variant="ghost" className="-ml-3" onClick={() => setHint(true)}>{t("Give me a hint")}</Button>}</div>
        </>
      ) : f && (
        <section className="mt-6 rounded-2xl border-2 border-brand p-6">
          <h2 className="text-2xl font-bold">{t("You finished the conversation")}</h2>
          <p className="mt-2 text-lg">{t("You said {n} words in {turns} replies.", { n: all.split(/\s+/).length, turns: said.length })} {f.usedWords.length > 0 && <>{t("Lesson words you used:")} <b>{f.usedWords.join(", ")}</b></>}</p>
          <p className="mt-2 text-muted">{t("Next time, try to say a little more in each reply.")}</p>
          <div className="mt-5 flex flex-wrap gap-2.5"><Button onClick={again}>{t("Play it again")}</Button><Button asChild variant="outline"><Link to={`/lessons/${lesson.slug}`}>{t("Study the words")}</Link></Button></div>
        </section>
      )}
      <div ref={end} />
    </div>
  );
}
