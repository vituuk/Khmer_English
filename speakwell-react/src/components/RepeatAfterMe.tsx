import { ArrowLeft, ArrowRight, Check, Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { compareText, plainExample, sameWords, type Word } from "@/shared";
import { Khmer, PlayButton } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { canRecognise, canRecord, useMicrophone } from "@/lib/speech";
import { useActions, useLearner } from "@/lib/store";
import { cn } from "@/lib/utils";

/** Listen to a sentence, say it, and see which words came through clearly. */
export function RepeatAfterMe({ words }: { words: Word[] }) {
  const [i, setI] = useState(0);
  return <Sentence key={words[i].id} word={words[i]} n={i + 1} total={words.length} go={(d) => setI(Math.max(0, Math.min(words.length - 1, i + d)))} />;
}
function Sentence({ word, n, total, go }: { word: Word; n: number; total: number; go: (d: number) => void }) {
  const { settings } = useLearner();
  const act = useActions();
  const mic = useMicrophone(settings.accent, { record: true });
  const text = plainExample(word.example);
  const finished = !mic.active && !!mic.text;
  const result = finished ? compareText(text, mic.text) : null;
  const clear = result?.filter((w) => w.ok).length ?? 0;
  const perfect = finished && sameWords(text, mic.text);
  const credited = useRef(false);
  useEffect(() => { if (perfect && !credited.current) { credited.current = true; act.word(word.id, { type: "review", correct: true }); } }, [perfect, act, word.id]);
  const voice = canRecognise() || canRecord();
  return (
    <section>
      <div className="krama rounded-3xl bg-field p-6 text-field-ink sm:p-9">
        <p className="mb-4 tabular-nums text-field-ink/80">{t("{n} of {total}", { n, total })}</p>
        <div className="bubble-a bg-white px-6 py-5 text-[#2a1521]"><p className="text-2xl font-bold leading-snug sm:text-[28px]">{result ? result.map((w, k) => <span key={k}>{k > 0 && " "}<span className={w.ok ? "text-[#0c6b5d]" : "text-[#b3340c] underline decoration-2 underline-offset-4"}>{w.text}</span></span>) : text}</p><Khmer className="text-lg">{word.exampleKhmer}</Khmer></div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <PlayButton id="rep" text={text} label={t("Listen")} variant="accent" showLabel /><PlayButton id="rep" slow text={text} label={t("Listen slowly")} variant="accent" showLabel />
          {voice && <button type="button" onClick={mic.active ? mic.stop : mic.start} aria-label={t(mic.active ? "Stop recording" : "Say it")} className={cn("grid size-20 place-items-center rounded-full", mic.active ? "recording bg-[#b3340c] text-white" : "bg-saffron text-saffron-ink hover:bg-saffron/85")}>{mic.active ? <Square className="size-8 fill-current" aria-hidden /> : <Mic className="size-9" aria-hidden />}</button>}
        </div>
        <p role="status" className="mt-4 min-h-7 text-center text-lg">{t(mic.error) || (mic.active ? t("Say the sentence, then press to stop.") : perfect ? <><Check className="mr-1 inline size-5" aria-hidden />{t("Every word was clear.")}</> : result ? t("{n} of {total} words were clear. Listen again to the underlined words.", { n: clear, total: result.length }) : t("Listen first. Then press the microphone and say it."))}</p>
        {mic.audioUrl && <audio controls src={mic.audioUrl} aria-label={t("Your recording")} className="mx-auto mt-3 w-full max-w-md" />}
      </div>
      <div className="mt-5 flex justify-between gap-3"><Button variant="outline" disabled={n === 1} onClick={() => go(-1)}><ArrowLeft aria-hidden />{t("Back")}</Button><Button disabled={n === total} onClick={() => go(1)}>{t("Next sentence")}<ArrowRight aria-hidden /></Button></div>
    </section>
  );
}
