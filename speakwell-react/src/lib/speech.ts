import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Settings } from "@/shared";

/* ---------- Text to speech ---------- */
let playing: string | null = null;
let run = 0;
const listeners = new Set<() => void>();
const setPlaying = (v: string | null) => { playing = v; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const usePlaying = () => useSyncExternalStore(subscribe, () => playing);

export function stopSpeaking() { run++; window.speechSynthesis?.cancel(); setPlaying(null); }

function findVoice(accent: string, index = 0) {
  const all = window.speechSynthesis?.getVoices().filter((v) => v.lang.replace("_", "-").startsWith("en")) ?? [];
  const exact = all.filter((v) => v.lang.replace("_", "-") === accent);
  const list = exact.length ? exact : all;
  return list[index % (list.length || 1)];
}
async function voicesReady() {
  const s = window.speechSynthesis;
  if (!s || s.getVoices().length) return;
  await new Promise<void>((r) => { const done = () => { s.removeEventListener("voiceschanged", done); r(); }; s.addEventListener("voiceschanged", done); setTimeout(done, 700); });
}
/** Speaks one or more lines. `id` lets a button show that it is the one playing. */
export async function speak(id: string, lines: string | string[], s: Pick<Settings, "accent" | "rate">): Promise<boolean> {
  stopSpeaking();
  const mine = ++run;
  setPlaying(id);
  await voicesReady();
  if (mine !== run) return true;
  const list = [lines].flat();
  try {
    if (window.speechSynthesis && findVoice(s.accent)) {
      for (const [i, text] of list.entries()) {
        if (mine !== run) return true;
        await new Promise<void>((resolve, reject) => {
          const u = new SpeechSynthesisUtterance(text);
          const voice = findVoice(s.accent, i % 2);
          u.voice = voice; u.lang = voice.lang; u.rate = s.rate;
          u.onend = () => resolve();
          u.onerror = (e) => (e.error === "canceled" || e.error === "interrupted" ? resolve() : reject(new Error(e.error)));
          window.speechSynthesis.speak(u);
        });
      }
      return true;
    }
    return false;
  } catch { return mine !== run; } finally { if (mine === run) setPlaying(null); }
}

const voiceFor = (prefix: string) => window.speechSynthesis?.getVoices().filter((v) => v.lang.toLowerCase().startsWith(prefix)) ?? [];
export async function hasVoice(lang: "en" | "km") { await voicesReady(); return voiceFor(lang).length > 0; }
/** Says one thing and reports how it ended. The listening player is built from these. */
export async function utter(text: string, o: { lang: "en" | "km"; accent: string; rate: number; voice?: number }): Promise<"ok" | "stopped" | "error"> {
  const mine = ++run;
  if (playing) setPlaying(null);
  const synth = window.speechSynthesis;
  await voicesReady();
  if (mine !== run) return "stopped";
  const voice = o.lang === "km" ? voiceFor("km")[0] : findVoice(o.accent, o.voice ?? 0);
  if (!synth || !voice) return "error";
  if (synth.speaking || synth.pending) synth.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = o.rate;
    // Some phones never report the end of speech, so move on after a generous wait.
    const timer = setTimeout(() => finish("ok"), 4000 + (text.length * 160) / o.rate);
    const finish = (r: "ok" | "error") => { clearTimeout(timer); resolve(mine === run ? r : "stopped"); };
    u.onend = () => finish("ok");
    u.onerror = (e) => finish(e.error === "canceled" || e.error === "interrupted" ? "ok" : "error");
    synth.speak(u);
  });
}

/* ---------- Speech to text and recording ---------- */
interface Recognition extends EventTarget {
  lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
}
const Recognizer = () => {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
export const canRecognise = () => !!Recognizer();
export const canRecord = () => !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
const MESSAGES: Record<string, string> = {
  "not-allowed": "The microphone is blocked. Allow it in your browser, or type your answer.",
  "service-not-allowed": "Voice typing is not available in this browser. Type your answer instead.",
  "audio-capture": "No microphone was found. Connect one, or type your answer.",
  network: "Voice typing needs an internet connection. Type your answer instead.",
};

/** Turns speech into text and, when asked, keeps a recording the learner can play back. */
export function useMicrophone(accent: string, { record = false } = {}) {
  const [active, setActive] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const rec = useRef<Recognition | null>(null);
  const media = useRef<MediaRecorder | null>(null);
  const started = useRef(0);
  const session = useRef(0);
  const url = useRef<string | null>(null);

  const finish = useCallback(() => {
    if (media.current?.state === "recording") media.current.stop();
    media.current = null;
    if (started.current) setSeconds((performance.now() - started.current) / 1000);
    started.current = 0;
    setActive(false);
  }, []);
  const stop = useCallback(() => { session.current++; rec.current?.stop(); finish(); }, [finish]);

  const start = useCallback(async () => {
    const mine = ++session.current;
    stopSpeaking();
    setText(""); setError(""); setSeconds(0); setActive(true);
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null; setAudioUrl(null);
    const R = Recognizer();
    // Android gives the microphone to one user at a time, so voice typing wins there.
    if (record && canRecord() && !(R && /Android/.test(navigator.userAgent))) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (mine !== session.current) { stream.getTracks().forEach((t) => t.stop()); return; }
        const chunks: Blob[] = [];
        const m = new MediaRecorder(stream);
        m.ondataavailable = (e) => chunks.push(e.data);
        m.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          url.current = URL.createObjectURL(new Blob(chunks, { type: m.mimeType }));
          setAudioUrl(url.current);
        };
        m.start(); media.current = m;
      } catch (e) {
        setError((e as Error).name === "NotFoundError" ? MESSAGES["audio-capture"] : MESSAGES["not-allowed"]);
        setActive(false);
        return;
      }
    }
    if (mine !== session.current) return;
    started.current = performance.now();
    if (!R) { if (!media.current) { setError(MESSAGES["service-not-allowed"]); setActive(false); } return; }
    const r = new R();
    rec.current = r;
    r.lang = accent; r.interimResults = true; r.continuous = record;
    r.onresult = (e) => setText(Array.from(e.results).map((x) => x[0].transcript.trim()).join(" "));
    r.onerror = (e) => { if (e.error !== "aborted" && e.error !== "no-speech") setError(MESSAGES[e.error] ?? "Voice typing stopped. Try again, or type your answer."); if (e.error === "no-speech") setError("We didn't hear anything. Move closer to the microphone and try again."); };
    r.onend = () => { if (rec.current === r && mine === session.current) finish(); };
    try { r.start(); } catch { finish(); }
  }, [accent, record, finish]);

  useEffect(() => () => {
    session.current++; rec.current?.abort();
    if (media.current?.state === "recording") media.current.stop();
    if (url.current) URL.revokeObjectURL(url.current);
  }, []);
  return { active, text, error, audioUrl, seconds, start, stop };
}
