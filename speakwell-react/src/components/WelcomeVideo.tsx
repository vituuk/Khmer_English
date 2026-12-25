import {
  Award, BookOpen, CalendarCheck, Check, ChevronLeft, ChevronRight, Drama, Dumbbell, Flame,
  Headphones, MessagesSquare, Pause, PenLine, Play, RotateCcw, ShieldCheck, Sparkles,
  SquareStack, Volume2, VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { KM } from "@/lib/km";
import { stopSpeaking } from "@/lib/speech";
import { useLearner } from "@/lib/store";
import { cn, storage } from "@/lib/utils";
import type { Language } from "@/shared";

const SEEN_KEY = "speakwell.welcomeSeen.v2";

function translate(lang: Language, en: string, vars?: Record<string, string | number>) {
  const s = lang === "km" ? KM[en] ?? en : en;
  return vars ? s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? "")) : s;
}

interface SceneDef {
  id: "welcome" | "level" | "today" | "lessons" | "practise" | "progress";
  duration: number;
  label: string;
  title: string;
  caption: string;
}

const SCENES: SceneDef[] = [
  {
    id: "welcome",
    duration: 12,
    label: "Welcome",
    title: "Welcome to SpeakWell",
    caption: "Learn 720 everyday English expressions across 5 levels and 24 topics, with Khmer translations and audio on every sentence.",
  },
  {
    id: "level",
    duration: 12,
    label: "1. Level",
    title: "Pick your level or take a quick test",
    caption: "Choose from A1 Beginner to C1 Advanced on the Home screen. Not sure? Take the short level test — nothing is locked.",
  },
  {
    id: "today",
    duration: 13,
    label: "2. Today's plan",
    title: "Follow Today's 10-minute plan",
    caption: "Every day you get 5 words and 4 guided steps: Listen, Quiz, Write 3 sentences, and Answer 1 question aloud.",
  },
  {
    id: "lessons",
    duration: 12,
    label: "3. Lessons",
    title: "Listen, read Khmer & see real chats",
    caption: "Browse by level or topic, search in English or Khmer, tap any play button to hear British or American audio, and read real conversations.",
  },
  {
    id: "practise",
    duration: 12,
    label: "4. Practise",
    title: "Practise 6 different ways",
    caption: "Build real fluency with Listening tracks, Speaking with your mic, Writing sentences, Flashcards, Quizzes, and Role-play conversations.",
  },
  {
    id: "progress",
    duration: 13,
    label: "5. Review",
    title: "Keep your streak & study offline",
    caption: "Words return after 3, 7, 14 and 30 days in Review so you never forget. Track your streak and back up progress anytime in Settings.",
  },
];

const audioSrc = (lang: Language, index: number) => `${import.meta.env.BASE_URL}guide/${lang}-${index}.mp3`;

const TOTAL_SECONDS = SCENES.reduce((sum, s) => sum + s.duration, 0);

function sceneStart(index: number) {
  let acc = 0;
  for (let i = 0; i < index; i++) acc += SCENES[i].duration;
  return acc;
}

function formatTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/* ---------- Module-level modal state ---------- */
const isFirstVisit = typeof window !== "undefined" && !storage.get<boolean>(SEEN_KEY);
let modalOpen = isFirstVisit;
let savedScene = 0;
let savedVoiceOn = true;
let savedGuideLang: Language | null = isFirstVisit ? "km" : null;
const subs = new Set<() => void>();
const notify = () => subs.forEach((fn) => fn());

export function openWelcomeVideo(lang?: Language) {
  savedScene = 0;
  savedVoiceOn = true;
  savedGuideLang = lang ?? null;
  modalOpen = true;
  notify();
}

function setModalOpen(next: boolean) {
  modalOpen = next;
  if (!next) {
    storage.set(SEEN_KEY, true);
    stopSpeaking();
  }
  notify();
}

function useWelcomeOpen() {
  return useSyncExternalStore((fn) => { subs.add(fn); return () => { subs.delete(fn); }; }, () => modalOpen);
}

/* ---------- Animated visual stage for each chapter ---------- */
function SceneVisual({ scene, progress, playing, t }: { scene: SceneDef["id"]; progress: number; playing: boolean; t: (en: string, vars?: Record<string, string | number>) => string }) {
  if (scene === "welcome") {
    return (
      <div key="welcome" className="video-scene-in flex h-full flex-col items-center justify-center px-4 text-center">
        <div className="mb-3 flex items-center gap-3">
          <span className="grid size-14 place-items-center rounded-2xl bg-saffron text-saffron-ink shadow-lg">
            <Sparkles className="size-7" aria-hidden />
          </span>
          <div className="text-left">
            <p className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">SpeakWell</p>
            <p className="text-sm text-field-ink/80">{t("English for Khmer speakers")}</p>
          </div>
        </div>
        <div className="mt-3 grid w-full max-w-md grid-cols-3 gap-2.5 text-center">
          {[
            ["5", t("Levels")],
            ["48", t("Lessons")],
            ["720", t("Expressions")],
          ].map(([num, label], i) => (
            <div
              key={label}
              className={cn(
                "rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 backdrop-blur-sm transition-all duration-500",
                progress > i * 0.18 ? "translate-y-0 opacity-100" : "translate-y-2 opacity-40",
              )}
            >
              <p className="text-xl font-extrabold text-saffron sm:text-2xl">{num}</p>
              <p className="text-xs font-semibold text-white/90 sm:text-sm">{label}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-black/30 px-4 py-1.5 text-xs font-semibold text-white/90 sm:text-sm">
          <span className={cn("rounded-full px-2.5 py-0.5 transition-colors", progress < 0.5 ? "bg-white text-[#6d1440]" : "text-white/80")}>English</span>
          <span aria-hidden>↔</span>
          <span lang="km" className={cn("rounded-full px-2.5 py-0.5 transition-colors", progress >= 0.5 ? "bg-white text-[#6d1440]" : "text-white/80")}>ភាសាខ្មែរ</span>
        </div>
      </div>
    );
  }

  if (scene === "level") {
    const levels = [
      ["A1", "Beginner"],
      ["A2", "Elementary"],
      ["B1", "Intermediate"],
      ["B2", "Upper intermediate"],
      ["C1", "Advanced"],
    ];
    const activeIdx = Math.min(levels.length - 1, Math.floor(progress * 5));
    return (
      <div key="level" className="video-scene-in flex h-full flex-col items-center justify-center px-4">
        <div className="grid w-full max-w-lg grid-cols-5 gap-2">
          {levels.map(([code, name], i) => {
            const active = i === activeIdx;
            return (
              <div
                key={code}
                className={cn(
                  "flex flex-col items-center rounded-xl border-2 px-2 py-3 text-center transition-all duration-300",
                  active ? "scale-105 border-saffron bg-saffron text-saffron-ink shadow-lg" : "border-white/15 bg-white/10 text-white",
                )}
              >
                <span className="text-lg font-extrabold sm:text-2xl">{code}</span>
                <span className="mt-1 hidden text-[11px] font-semibold leading-tight sm:block">{t(name)}</span>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <span className="rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white sm:text-sm">
            {t("Not sure? Take the level test")}
          </span>
          <span className="rounded-xl bg-good-soft px-3 py-1.5 text-xs font-bold text-good sm:text-sm">
            {t("Nothing is locked")}
          </span>
        </div>
      </div>
    );
  }

  if (scene === "today") {
    const steps = [
      { icon: Headphones, name: "Listen to 5 words" },
      { icon: Dumbbell, name: "Take a short quiz" },
      { icon: PenLine, name: "Write 3 sentences" },
      { icon: MessagesSquare, name: "Answer 1 question aloud" },
    ];
    const completed = Math.floor(progress * 4.4);
    return (
      <div key="today" className="video-scene-in flex h-full flex-col items-center justify-center px-4">
        <div className="grid w-full max-w-lg grid-cols-2 gap-2.5 sm:grid-cols-4">
          {steps.map((s, i) => {
            const Icon = s.icon;
            const done = i < completed;
            const current = i === completed;
            return (
              <div
                key={s.name}
                className={cn(
                  "flex flex-col justify-between rounded-xl border-2 p-3 text-left transition-all duration-300",
                  done ? "border-good bg-good-soft text-good" : current ? "scale-[1.03] border-saffron bg-white text-[#5c1035] shadow-lg" : "border-white/15 bg-white/10 text-white/85",
                )}
              >
                {done ? <Check className="size-5 shrink-0" aria-hidden /> : <Icon className="size-5 shrink-0" aria-hidden />}
                <span className="mt-2 text-xs font-bold leading-snug sm:text-[13px]">{t(s.name)}</span>
              </div>
            );
          })}
        </div>
        <div className="mt-4 w-full max-w-lg">
          <div className="mb-1 flex justify-between text-xs font-semibold text-white/90">
            <span>{t("Today's goal")}</span>
            <span>{Math.min(5, Math.ceil(progress * 5))} / 5 {t("words")}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-saffron transition-all duration-300" style={{ width: `${Math.min(100, progress * 110)}%` }} />
          </div>
        </div>
      </div>
    );
  }

  if (scene === "lessons") {
    return (
      <div key="lessons" className="video-scene-in flex h-full flex-col items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-white/15 bg-white/10 p-4 text-left text-white backdrop-blur-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-lg font-extrabold text-white sm:text-xl">grab a bite</p>
              <p className="font-[var(--font-ipa)] text-xs text-field-ink/80">/ɡræb ə baɪt/</p>
              <p lang="km" className="mt-0.5 text-sm text-saffron">ញ៉ាំអីបន្តិចបន្តួច</p>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-saffron px-3 py-2 text-saffron-ink shadow">
              <Volume2 className="size-4 shrink-0" aria-hidden />
              <span className="flex h-4 items-end gap-0.5" aria-hidden>
                {[0, 1, 2, 3].map((b) => (
                  <span
                    key={b}
                    className={cn("w-1 rounded-full bg-saffron-ink", playing && "eq-bar")}
                    style={{ height: `${8 + (b % 3) * 4}px`, animationDelay: `${b * 0.15}s` }}
                  />
                ))}
              </span>
            </div>
          </div>
          <div className="mt-3 space-y-2 text-xs sm:text-sm">
            <div className={cn("bubble-a max-w-[85%] bg-white/95 px-3 py-2 font-medium text-[#2a1521] transition-all duration-500", progress > 0.2 ? "opacity-100" : "opacity-40")}>
              Are you hungry? Let's <b>grab a bite</b> after class.
            </div>
            <div className={cn("bubble-b ml-auto max-w-[80%] bg-saffron px-3 py-2 font-semibold text-saffron-ink transition-all duration-500", progress > 0.5 ? "opacity-100" : "opacity-30")}>
              Good idea! There's a noodle shop nearby.
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (scene === "practise") {
    const items = [
      { icon: Headphones, name: "Listening" },
      { icon: MessagesSquare, name: "Speaking" },
      { icon: PenLine, name: "Writing" },
      { icon: SquareStack, name: "Flashcards" },
      { icon: Dumbbell, name: "Quiz" },
      { icon: Drama, name: "Role-play" },
    ];
    const activeIdx = Math.min(items.length - 1, Math.floor(progress * 6));
    return (
      <div key="practise" className="video-scene-in flex h-full flex-col items-center justify-center px-4">
        <div className="grid w-full max-w-lg grid-cols-3 gap-2.5">
          {items.map((item, i) => {
            const Icon = item.icon;
            const active = i === activeIdx;
            return (
              <div
                key={item.name}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3 py-3 transition-all duration-300",
                  active ? "scale-[1.03] border-saffron bg-saffron text-saffron-ink shadow-lg" : "border-white/15 bg-white/10 text-white",
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden />
                <span className="truncate text-xs font-bold sm:text-sm">{t(item.name)}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // progress scene
  const intervals = ["3d", "7d", "14d", "30d"];
  const lit = Math.ceil(progress * 4);
  return (
    <div key="progress" className="video-scene-in flex h-full flex-col items-center justify-center px-4">
      <div className="grid w-full max-w-lg gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 text-left text-white">
          <div className="flex items-center gap-2 text-saffron">
            <Flame className="size-5 fill-saffron" aria-hidden />
            <span className="text-sm font-extrabold">{t("Daily streak & badges")}</span>
          </div>
          <div className="mt-2.5 flex gap-1.5">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <span
                key={i}
                className={cn(
                  "grid size-7 place-items-center rounded-lg text-xs font-bold transition-colors",
                  i < Math.min(5, Math.ceil(progress * 5)) ? "bg-good-soft text-good" : "bg-white/10 text-white/60",
                )}
              >
                {d}
              </span>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 text-left text-white">
          <div className="flex items-center gap-2 text-saffron">
            <RotateCcw className="size-5" aria-hidden />
            <span className="text-sm font-extrabold">{t("Smart review")}</span>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5">
            {intervals.map((iv, i) => (
              <span
                key={iv}
                className={cn(
                  "flex-1 rounded-lg py-1.5 text-center text-xs font-bold transition-colors",
                  i < lit ? "bg-saffron text-saffron-ink" : "bg-white/10 text-white/70",
                )}
              >
                {iv}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-white/90 sm:text-sm">
        <span className="inline-flex items-center gap-1.5"><Award className="size-4 text-saffron" aria-hidden />{t("Earn badges")}</span>
        <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-4 text-saffron" aria-hidden />{t("Works offline & backup in Settings")}</span>
      </div>
    </div>
  );
}

/* ---------- Main Welcome Video Modal ---------- */
export function WelcomeVideoModal() {
  const open = useWelcomeOpen();
  const { settings } = useLearner();
  const navigate = useNavigate();

  const [index, setIndex] = useState(() => savedScene);
  const [local, setLocal] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [finished, setFinished] = useState(false);
  const [guideLang, setGuideLang] = useState<Language>(() => savedGuideLang ?? settings.language);
  const [voiceOn, setVoiceOn] = useState(() => savedVoiceOn);
  const [voiceLang, setVoiceLang] = useState<Language>(() => savedGuideLang ?? settings.language);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedTrack = useRef<string>("");

  const t = useCallback((en: string, vars?: Record<string, string | number>) => translate(guideLang, en, vars), [guideLang]);

  const stopAudio = useCallback(() => {
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.onended = null;
      a.ontimeupdate = null;
      a.onerror = null;
    }
    loadedTrack.current = "";
  }, []);

  // Reset playback state when opened or closed.
  useEffect(() => {
    if (open) {
      stopSpeaking();
      const initialLang = savedGuideLang ?? settings.language;
      setIndex(savedScene);
      setLocal(0);
      setFinished(false);
      setPlaying(true);
      setGuideLang(initialLang);
      setVoiceOn(savedVoiceOn);
      setVoiceLang(initialLang);
      setAutoplayBlocked(false);
    } else {
      stopAudio();
    }
    return () => stopAudio();
  }, [open, settings.language, stopAudio]);

  const currentScene = SCENES[index];

  // Real MP3 audio playback synced to the current scene & language.
  useEffect(() => {
    if (!open) return;
    if (!voiceOn || !playing || finished) {
      audioRef.current?.pause();
      return;
    }
    const trackKey = `${voiceLang}-${index}`;
    let audio = audioRef.current;
    if (!audio) {
      audio = new Audio();
      audioRef.current = audio;
    }
    const isNewTrack = loadedTrack.current !== trackKey;
    if (isNewTrack) {
      loadedTrack.current = trackKey;
      audio.src = audioSrc(voiceLang, index);
      audio.currentTime = 0;
    }
    audio.playbackRate = Math.max(0.85, Math.min(1.25, settings.rate));
    audio.ontimeupdate = () => {
      if (audio && audio.duration && Number.isFinite(audio.duration)) {
        setLocal(Math.min(1, audio.currentTime / audio.duration));
      }
    };
    audio.onended = () => {
      loadedTrack.current = "";
      if (index + 1 < SCENES.length) {
        const next = index + 1;
        savedScene = next;
        setIndex(next);
        setLocal(0);
      } else {
        setLocal(1);
        setFinished(true);
        setPlaying(false);
      }
    };
    audio.onerror = () => {
      loadedTrack.current = "";
    };
    const p = audio.play();
    if (p) {
      p.then(() => setAutoplayBlocked(false)).catch(() => {
        setAutoplayBlocked(true);
      });
    }
  }, [open, voiceOn, playing, finished, index, voiceLang, settings.rate]);

  // Fallback timer clock when muted or waiting for autoplay unlock.
  useEffect(() => {
    if (!open || !playing || finished || (voiceOn && !autoplayBlocked)) return;
    let raf = 0;
    let prev = performance.now();
    const dur = SCENES[index].duration;
    const tick = (now: number) => {
      const dt = Math.min(0.2, (now - prev) / 1000);
      prev = now;
      setLocal((curr) => {
        const next = curr + dt / dur;
        if (next >= 1) {
          if (index + 1 < SCENES.length) {
            const nextIdx = index + 1;
            savedScene = nextIdx;
            setIndex(nextIdx);
            return 0;
          }
          setFinished(true);
          setPlaying(false);
          return 1;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open, playing, finished, voiceOn, autoplayBlocked, index]);

  const time = sceneStart(index) + local * currentScene.duration;

  const jumpTo = useCallback((sceneIndex: number) => {
    const clamped = Math.max(0, Math.min(SCENES.length - 1, sceneIndex));
    stopAudio();
    savedScene = clamped;
    setIndex(clamped);
    setLocal(0);
    setFinished(false);
    setPlaying(true);
    setAutoplayBlocked(false);
  }, [stopAudio]);

  const togglePlay = useCallback(() => {
    if (finished) {
      jumpTo(0);
      return;
    }
    if (autoplayBlocked && voiceOn) {
      setAutoplayBlocked(false);
      void audioRef.current?.play();
      return;
    }
    setPlaying((p) => !p);
  }, [finished, autoplayBlocked, voiceOn, jumpTo]);

  const unlockAudio = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    savedVoiceOn = true;
    setVoiceOn(true);
    setAutoplayBlocked(false);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      void audioRef.current.play();
    }
  }, []);

  const selectGuideLanguage = useCallback((lang: Language) => {
    stopAudio();
    savedGuideLang = lang;
    savedVoiceOn = true;
    savedScene = index;
    setGuideLang(lang);
    setVoiceLang(lang);
    setVoiceOn(true);
    setAutoplayBlocked(false);
    setFinished(false);
    setPlaying(true);
    setLocal(0);
  }, [index, stopAudio]);

  const selectVoiceLanguage = useCallback((lang: Language) => {
    stopAudio();
    savedVoiceOn = true;
    setVoiceLang(lang);
    setVoiceOn(true);
    setAutoplayBlocked(false);
    setFinished(false);
    setPlaying(true);
    setLocal(0);
  }, [stopAudio]);

  const toggleVoice = useCallback(() => {
    setVoiceOn((v) => {
      const next = !v;
      savedVoiceOn = next;
      if (!next) {
        stopAudio();
        setAutoplayBlocked(false);
      } else {
        setAutoplayBlocked(false);
      }
      return next;
    });
  }, [stopAudio]);

  const go = (path: string) => {
    setModalOpen(false);
    navigate(path);
  };

  return (
    <Dialog open={open} onOpenChange={setModalOpen}>
      <DialogContent
        title={t("How SpeakWell works")}
        description={t("A 1-minute guided tour for new learners.")}
        className="w-[min(54rem,calc(100vw-1.5rem))] p-4 sm:p-6"
      >
        {/* Two guide options: Watch in Khmer or English (guide only; site stays normal) */}
        <div lang={guideLang}>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-muted">
            {t("Step {n} of {total}", { n: index + 1, total: SCENES.length })}: <span className="text-ink">{t(currentScene.title)}</span>
          </p>
          <div role="group" aria-label={t("Watch guide language")} className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-muted">{t("Watch in")}:</span>
            <div className="flex rounded-xl bg-soft p-1">
              {(["km", "en"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  lang={l}
                  aria-pressed={guideLang === l}
                  onClick={() => selectGuideLanguage(l)}
                  className="min-h-8 rounded-lg px-3 text-xs font-semibold text-muted transition-colors aria-pressed:bg-brand aria-pressed:text-brand-ink"
                >
                  {l === "km" ? "ខ្មែរ" : "English"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 16:9 Animated Video Stage */}
        <div
          role="button"
          tabIndex={0}
          aria-label={playing ? t("Pause video") : t("Play video")}
          onClick={togglePlay}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") { e.preventDefault(); togglePlay(); }
            if (e.key === "ArrowRight") { e.preventDefault(); jumpTo(index + 1); }
            if (e.key === "ArrowLeft") { e.preventDefault(); jumpTo(index - 1); }
          }}
          className="krama relative mt-3 flex aspect-[16/10] w-full flex-col justify-between overflow-hidden rounded-2xl bg-field text-field-ink shadow-inner select-none sm:aspect-video"
        >
          {/* Top overlay badge */}
          <div className="flex items-center justify-between px-4 pt-3 text-xs font-semibold text-white/85">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1">
              <span className={cn("size-2 rounded-full", playing ? "bg-saffron animate-pulse" : "bg-white/50")} />
              {playing ? t("Playing guide") : finished ? t("Finished") : t("Paused")}
            </span>
            <span className="rounded-full bg-black/30 px-2.5 py-1 tabular-nums">
              {formatTime(time)} / {formatTime(TOTAL_SECONDS)}
            </span>
          </div>

          {/* Center animated scene */}
          <div className="min-h-0 flex-1 py-2">
            <SceneVisual scene={currentScene.id} progress={local} playing={playing} t={t} />
          </div>

          {/* Subtitle / Caption bar */}
          <div className="bg-gradient-to-t from-black/80 via-black/60 to-transparent px-4 pb-3.5 pt-5 text-center">
            <p className="mx-auto max-w-2xl text-sm font-medium leading-relaxed text-white sm:text-[15px]">
              {t(currentScene.caption)}
            </p>
          </div>

          {/* Autoplay blocked overlay: one tap unlocks sound */}
          {playing && autoplayBlocked && voiceOn && (
            <div className="absolute inset-x-0 top-12 flex justify-center">
              <button
                type="button"
                onClick={unlockAudio}
                className="inline-flex items-center gap-2 rounded-full bg-saffron px-4 py-2 text-sm font-bold text-saffron-ink shadow-xl transition-transform hover:scale-105"
              >
                <Volume2 className="size-4" aria-hidden />
                {t("Tap to hear sound")}
              </button>
            </div>
          )}

          {/* Center play/replay overlay when paused */}
          {!playing && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/25">
              <span className="grid size-16 place-items-center rounded-full bg-saffron text-saffron-ink shadow-xl">
                {finished ? <RotateCcw className="size-7" aria-hidden /> : <Play className="ml-0.5 size-7 fill-current" aria-hidden />}
              </span>
            </div>
          )}
        </div>

        {/* Segmented Video Timeline Scrubber */}
        <div className="mt-3 flex gap-1.5" role="group" aria-label={t("Video chapters")}>
          {SCENES.map((s, i) => {
            const fill = i < index ? 100 : i === index ? local * 100 : 0;
            return (
              <button
                key={s.id}
                type="button"
                aria-label={`${t(s.label)} — ${t(s.title)}`}
                onClick={() => jumpTo(i)}
                className="group relative h-2.5 flex-1 overflow-hidden rounded-full bg-lotus transition-transform hover:scale-y-125"
              >
                <span className="block h-full rounded-full bg-brand transition-[width] duration-100" style={{ width: `${fill}%` }} />
              </button>
            );
          })}
        </div>

        {/* Player Controls Row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Button type="button" size="sm" variant="default" onClick={togglePlay}>
              {playing ? <Pause className="size-4" aria-hidden /> : finished ? <RotateCcw className="size-4" aria-hidden /> : <Play className="size-4 fill-current" aria-hidden />}
              {playing ? t("Pause") : finished ? t("Replay") : t("Play")}
            </Button>
            <Button type="button" size="sm" variant="soft" onClick={() => jumpTo(index - 1)} disabled={index === 0} aria-label={t("Previous step")}>
              <ChevronLeft className="size-4" aria-hidden />
            </Button>
            <Button type="button" size="sm" variant="soft" onClick={() => jumpTo(index + 1)} disabled={index === SCENES.length - 1} aria-label={t("Next step")}>
              <ChevronRight className="size-4" aria-hidden />
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div role="group" aria-label={t("Voice language")} className="flex rounded-xl bg-soft p-1">
              {(["km", "en"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  lang={l}
                  aria-pressed={voiceOn && voiceLang === l}
                  onClick={() => selectVoiceLanguage(l)}
                  className="flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-muted transition-colors aria-pressed:bg-saffron aria-pressed:text-saffron-ink"
                >
                  <Volume2 className="size-3.5" aria-hidden />
                  {l === "km" ? t("Khmer voice") : t("English voice")}
                </button>
              ))}
            </div>
            <Button type="button" size="sm" variant={voiceOn ? "outline" : "soft"} onClick={toggleVoice}>
              {voiceOn ? <VolumeX className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
              {voiceOn ? t("Mute") : t("Turn on voice")}
            </Button>
          </div>
        </div>

        {/* Clickable Chapter Pills */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {SCENES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => jumpTo(i)}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors",
                i === index ? "bg-lotus text-lotus-ink ring-1 ring-brand" : "bg-soft text-muted hover:text-ink",
              )}
            >
              {t(s.label)}
            </button>
          ))}
        </div>

        {/* Footer Quick-Start Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-line pt-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="accent" onClick={() => go("/today")}>
              <CalendarCheck className="size-4" aria-hidden />
              {t("Start today's plan")}
            </Button>
            <Button type="button" variant="outline" onClick={() => go("/level-test")}>
              <BookOpen className="size-4" aria-hidden />
              {t("Take the level test")}
            </Button>
          </div>
          <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
            {t("Start exploring")}
          </Button>
        </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
