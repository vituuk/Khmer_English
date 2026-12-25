import { ArrowLeft, ArrowRight, Check, Mic, RotateCw, Shuffle, Square, Star } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { isMarked, normalise, shuffle, speakable, type Word } from "@/shared";
import { Badge, Progress } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { Empty, Example, Ipa, Khmer, Labels, LessonsByLevel, PageTitle, PlayButton } from "@/components/shared";
import { canRecognise, useMicrophone } from "@/lib/speech";
import { useActions, useLearner, useWordSet, type WordSet } from "@/lib/store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { NotFound } from "./NotFound";

export const FlashcardHub = () => (
  <><PageTitle title={t("Flashcards")} action={<Button asChild variant="accent"><Link to="/flashcards/daily">{t("Today's five words")}</Link></Button>}>{t("Say the word before you turn the card.")}</PageTitle><LessonsByLevel to={(l) => `/flashcards/${l.slug}`} /></>
);
export function Flashcards() {
  const { set = "" } = useParams();
  const data = useWordSet(set);
  if (!data) return <NotFound />;
  return <Deck key={set} data={data} set={set} />;
}

function PronunciationCheck({ word }: { word: Word }) {
  const { settings } = useLearner();
  const mic = useMicrophone(settings.accent);
  const target = normalise(speakable(word.term));
  const heard = normalise(mic.text);
  const match = !!heard && ` ${heard} `.includes(` ${target} `);
  if (!canRecognise()) return <p className="text-center text-[15px] text-muted">{t("To check your pronunciation, open this page in Chrome, Edge or Safari.")}</p>;
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <Button variant="soft" onClick={mic.active ? mic.stop : mic.start}>{mic.active ? <Square aria-hidden /> : <Mic aria-hidden />}{t(mic.active ? "Stop listening" : "Practise pronunciation")}</Button>
      <p aria-live="polite" className={cn("min-h-6", match ? "font-semibold text-good" : "text-muted")}>
        {t(mic.error) || (mic.active ? (mic.text ? t("Hearing: {text}", { text: mic.text }) : t('Say "{text}"', { text: speakable(word.term) })) : heard ? t(match ? 'Clear! We heard "{text}".' : 'We heard "{text}". Listen once more, then try again.', { text: mic.text }) : "")}
      </p>
    </div>
  );
}
function Deck({ data, set }: { data: WordSet; set: string }) {
  const { state } = useLearner();
  const act = useActions();
  const [deck, setDeck] = useState(data.words); // fixed for this visit, even as lists change
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const go = useCallback((d: number) => { setFlipped(false); setI((n) => Math.max(0, Math.min(deck.length, n + d))); }, [deck.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("button, a, input, textarea, select, [role=dialog]") && e.key === " ") return;
      if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); else if (e.key === " ") { e.preventDefault(); setFlipped((f) => !f); }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [go]);

  const back = { to: data.back, label: t("Back") };
  if (!deck.length) return <><PageTitle back={back} title={t(data.title)} /><Empty title={t("No cards here yet")} action={<Button asChild><Link to="/flashcards">{t("Choose a lesson")}</Link></Button>}>{t("Words join this set as you study and mark them.")}</Empty></>;
  const word = deck[i];
  if (!word) {
    const learned = deck.filter((w) => state.words[w.id]?.learnedAt).length;
    return <><PageTitle back={back} title={t(data.title)} /><Empty title={t("That's the whole set")} action={<div className="flex flex-wrap gap-2.5"><Button asChild><Link to={`/quiz/${set}`}>{t("Prove it in a quiz")}</Link></Button><Button variant="outline" onClick={() => { setDeck(shuffle(deck)); setI(0); }}>{t("Shuffle and repeat")}</Button></div>}>{t("{learned} learned and {marked} marked, out of {total}. Marked words count once you get them right in a quiz.", { learned, marked: deck.filter((w) => isMarked(state.words[w.id])).length, total: deck.length })}</Empty></>;
  }
  const p = state.words[word.id];
  const known = !!p?.learnedAt || isMarked(p);
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle back={back} title={t(data.title)} action={<Button variant="outline" onClick={() => { setDeck(shuffle(deck)); setI(0); setFlipped(false); }}><Shuffle aria-hidden />{t("Shuffle")}</Button>} />
      <div className="mb-4 flex items-center gap-4"><Progress value={((i + 1) / deck.length) * 100} label={t("Position in the set")} /><span className="shrink-0 tabular-nums text-muted">{t("{n} of {total}", { n: i + 1, total: deck.length })}</span></div>
      <div className="flip-scene" key={word.id}>
        <div className="flip-inner grid" style={{ transform: flipped ? "rotateY(180deg)" : undefined }}>
          <div inert={flipped} onClick={() => setFlipped(true)} className="flip-face krama col-start-1 row-start-1 flex min-h-[23rem] cursor-pointer flex-col items-center justify-center gap-4 rounded-3xl bg-field p-8 text-center text-field-ink">
            <p className="text-[clamp(2rem,7vw,3.5rem)] font-extrabold leading-tight tracking-tight">{word.term}</p>
            <Ipa className="text-xl text-field-ink/85">{word.ipa}</Ipa>
            <div className="flex gap-2"><PlayButton id={`c:${word.id}`} text={speakable(word.term)} label={t("Listen")} variant="accent" /><PlayButton id={`c:${word.id}`} slow text={speakable(word.term)} label={t("Listen slowly")} variant="accent" /></div>
          </div>
          <div inert={!flipped} onClick={() => setFlipped(false)} style={{ transform: "rotateY(180deg)" }} className="flip-face col-start-1 row-start-1 flex min-h-[23rem] cursor-pointer flex-col justify-center gap-4 rounded-3xl border-2 border-brand bg-surface p-7 sm:p-10">
            <div className="flex flex-wrap items-center gap-2"><b className="text-2xl">{word.term}</b><Badge>{t(word.pos)}</Badge><Labels word={word} /></div>
            <p className="text-xl leading-snug">{word.definition[0].toUpperCase() + word.definition.slice(1)}.</p>
            <Khmer force className="text-xl text-brand">{word.khmer}</Khmer>
            <p className="bubble-a self-start bg-lotus px-5 py-3 text-lg text-lotus-ink"><Example text={word.example} /><br /><Khmer force className="text-base">{word.exampleKhmer}</Khmer></p>
          </div>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-[auto_1fr_auto] items-center gap-3">
        <Button variant="outline" size="icon" aria-label={t("Previous card")} disabled={i === 0} onClick={() => go(-1)}><ArrowLeft aria-hidden /></Button>
        <Button variant="ghost" onClick={() => setFlipped(!flipped)}><RotateCw aria-hidden />{t(flipped ? "Show word" : "Show meaning")}</Button>
        <Button variant="outline" size="icon" aria-label={t("Next card")} onClick={() => go(1)}><ArrowRight aria-hidden /></Button>
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2.5">
        <Button variant={known ? "soft" : "default"} aria-pressed={known} onClick={() => { act.known(word.id, !known); if (!known) go(1); }}><Check aria-hidden />{t(p?.learnedAt ? "Learned" : known ? "Marked" : "I know this")}</Button>
        <Button variant="outline" aria-pressed={!!p?.favorite} onClick={() => act.favorite(word.id, !p?.favorite)}><Star aria-hidden className={cn(p?.favorite && "fill-saffron")} />{t(p?.favorite ? "In favourites" : "Add to favourites")}</Button>
      </div>
      <div className="mt-6"><PronunciationCheck key={word.id} word={word} /></div>
      <p className="mt-4 hidden text-center text-[15px] text-muted lg:block">{t("Keyboard: space turns the card, arrow keys move.")}</p>
    </div>
  );
}
