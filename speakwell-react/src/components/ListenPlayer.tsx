import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildTrack, defaultListen, plainExample, speakable, trackMinutes, wordStart, type ListenOptions, type Part, type Word } from "@/shared";
import { Ipa } from "@/components/shared";
import { Progress, Select, Switch } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { hasVoice, stopSpeaking, utter } from "@/lib/speech";
import { useActions, useLearner } from "@/lib/store";
import { cn, storage } from "@/lib/utils";

const PART: Record<Part, string> = { word: "The word", meaning: "What it means", khmer: "In Khmer", sentence: "In a sentence", conversation: "In a conversation", repeat: "Listen, then say it", recap: "Quick recap" };
const OPTIONS: [keyof ListenOptions, string][] = [["meaning", "Meaning in English"], ["khmer", "Khmer voice"], ["conversation", "Conversations"], ["repeat", "Time to repeat"]];

/** Plays a set of words as one spoken lesson. It needs no looking or tapping after Play. */
export function ListenPlayer({ words, title, subtitle, autoPlay, onFinish, simple }: { words: Word[]; title: string; subtitle?: string; autoPlay?: boolean; onFinish: () => void; simple?: boolean }) {
  const { settings } = useLearner();
  const act = useActions();
  const [options, setOptions] = useState<ListenOptions>(() => ({ ...defaultListen, ...storage.get<Partial<ListenOptions>>("speakwell.listen") }));
  const [khmerVoice, setKhmerVoice] = useState<boolean | null>(null);
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const [list, setList] = useState(false);
  const track = useMemo(() => buildTrack(words, { ...options, khmer: options.khmer && khmerVoice === true }), [words, options, khmerVoice]);
  const live = useRef({ track, settings, onFinish, pos });
  live.current = { track, settings, onFinish, pos };
  const token = useRef(0);

  const pause = useCallback(() => { token.current++; stopSpeaking(); setPlaying(false); }, []);
  const play = useCallback(async (from: number) => {
    const mine = ++token.current;
    setPlaying(true); setError(false);
    for (let i = from; i < live.current.track.length; i++) {
      const s = live.current.track[i], cfg = live.current.settings;
      setPos(i);
      const r = await utter(s.text, { lang: s.lang, accent: cfg.accent, rate: Math.max(0.5, cfg.rate * (s.slow ? 0.7 : 1)), voice: s.voice });
      if (mine !== token.current) return;
      if (r === "error" && s.lang === "en") { setPlaying(false); setError(true); return; }
      await new Promise((done) => setTimeout(done, s.pause));
      if (mine !== token.current) return;
    }
    setPlaying(false); setPos(0);
    live.current.onFinish();
  }, []);
  useEffect(() => { hasVoice("km").then(setKhmerVoice); }, []);
  useEffect(() => () => { token.current++; stopSpeaking(); }, []);
  // Start by itself when one lesson follows another.
  const ready = khmerVoice !== null;
  useEffect(() => { if (autoPlay && ready) void play(0); }, [autoPlay, ready, play]);
  // Keep the screen on, because phones stop speech when they lock.
  useEffect(() => {
    if (!playing) return;
    let lock: { release(): Promise<void> } | null = null, on = true;
    navigator.wakeLock?.request("screen").then((l) => { if (on) lock = l; else void l.release(); }).catch(() => undefined);
    return () => { on = false; void lock?.release().catch(() => undefined); };
  }, [playing]);

  const now = track[Math.min(pos, track.length - 1)];
  const word = words[now.word];
  const go = (w: number) => { const i = wordStart(track, Math.max(0, Math.min(words.length - 1, w))); setPos(i); if (playing) void play(i); };
  const change = (key: keyof ListenOptions, value: boolean) => {
    const wasPlaying = playing, w = now.word;
    pause();
    const next = { ...options, [key]: value };
    setOptions(next); storage.set("speakwell.listen", next);
    const i = wordStart(buildTrack(words, { ...next, khmer: next.khmer && khmerVoice === true }), w);
    setPos(i);
    if (wasPlaying) setTimeout(() => void play(i));
  };
  const line = now.part === "conversation" ? now.text : plainExample(word.example);
  const khmer = settings.showKhmer;
  return (
    <div>
      <section aria-label={t("Listening player")} className="krama rounded-3xl bg-field p-6 text-field-ink sm:p-9">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="text-lg font-bold">{title}</p><p className="text-field-ink/80">{subtitle ?? t("About {n} min", { n: trackMinutes(track, settings.rate) })}</p></div>
        <div className="flex min-h-72 flex-col items-center justify-center gap-3 py-6 text-center">
          <p aria-live="off" className="rounded-lg bg-white/15 px-3 py-1 font-semibold">{t(PART[now.part])}</p>
          <p className="text-[clamp(2rem,7vw,3.25rem)] font-extrabold leading-tight tracking-tight">{speakable(word.term)}</p>
          <p><Ipa className="text-field-ink/80">{word.ipa}</Ipa>{khmer && <><br /><span lang="km" className="text-lg">{word.khmer}</span></>}</p>
          <p className={cn("max-w-xl px-5 py-3 text-lg leading-snug sm:text-xl", now.part === "conversation" && now.voice === 1 ? "bubble-b bg-saffron text-saffron-ink" : "bubble-a bg-white text-[#2a1521]")}>{now.part === "meaning" ? now.text : line}{khmer && now.part !== "conversation" && now.part !== "meaning" && <><br /><span lang="km" className="text-base">{word.exampleKhmer}</span></>}</p>
        </div>
        <Progress onField value={((pos + 1) / track.length) * 100} label={t("Progress")} />
        <p className="mt-2 text-center tabular-nums text-field-ink/80">{t("{n} of {total}", { n: now.word + 1, total: words.length })}</p>
        <div className="mt-3 flex items-center justify-center gap-4">
          <Button variant="ghost" size="icon" className="size-14 text-field-ink hover:bg-field-soft" aria-label={t("Previous word")} onClick={() => go(now.word - 1)}><SkipBack aria-hidden className="size-7" /></Button>
          <Button variant="accent" className="size-20 rounded-full p-0" aria-label={t(playing ? "Pause" : "Play")} onClick={() => (playing ? pause() : void play(pos))}>{playing ? <Pause aria-hidden className="size-9 fill-current" /> : <Play aria-hidden className="ml-1 size-9 fill-current" />}</Button>
          <Button variant="ghost" size="icon" className="size-14 text-field-ink hover:bg-field-soft" aria-label={t("Next word")} onClick={() => go(now.word + 1)}><SkipForward aria-hidden className="size-7" /></Button>
        </div>
      </section>
      {error && <p role="alert" className="mt-4 rounded-xl bg-bad-soft px-4 py-3 font-semibold text-bad">{t("This device has no English voice. Try Chrome, Edge or Safari.")}</p>}
      {!simple && (
        <>
          <fieldset className="mt-5 grid gap-x-8 gap-y-1 rounded-2xl border border-line p-5 sm:grid-cols-2">
            <legend className="px-2 font-semibold">{t("What you hear")}</legend>
            {OPTIONS.map(([k, label]) => { const off = k === "khmer" && khmerVoice === false; return <div key={k} className="flex min-h-12 items-center justify-between gap-4"><label htmlFor={`o-${k}`}>{t(label)}{off && <span className="block text-sm text-muted">{t("This device has no Khmer voice, so Khmer is shown on screen.")}</span>}</label><Switch id={`o-${k}`} checked={options[k] && !off} disabled={off} onCheckedChange={(v) => change(k, v)} /></div>; })}
            <label className="flex min-h-12 items-center justify-between gap-4 sm:col-span-2"><span>{t("Speaking speed")}</span><Select id="listen-rate" value={settings.rate} onChange={(e) => act.settings({ rate: +e.target.value })} className="w-40"><option value={0.7}>{t("Slow")}</option><option value={0.9}>{t("Relaxed")}</option><option value={1}>{t("Normal")}</option><option value={1.15}>{t("Fast")}</option></Select></label>
          </fieldset>
          <Button variant="ghost" className="mt-3" aria-expanded={list} onClick={() => setList(!list)}>{t(list ? "Hide the word list" : "Show the word list")}</Button>
          {list && <ol className="mt-1">{words.map((w, i) => <li key={w.id}><button type="button" aria-current={i === now.word} onClick={() => { const s = wordStart(track, i); setPos(s); void play(s); }} className="flex w-full items-baseline gap-4 border-b border-line px-3 py-3 text-left hover:bg-soft aria-[current=true]:bg-lotus aria-[current=true]:text-lotus-ink"><b className="basis-2/5 text-lg">{speakable(w.term)}</b><span className="flex-1">{khmer ? <span lang="km">{w.khmer}</span> : w.definition}</span></button></li>)}</ol>}
        </>
      )}
    </div>
  );
}
