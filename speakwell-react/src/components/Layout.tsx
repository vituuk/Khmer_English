import { BookOpen, CalendarCheck, ChartNoAxesColumn, CirclePlay, Dumbbell, Home, Menu, RotateCcw, Settings, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { isDue } from "@/shared";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { openWelcomeVideo, WelcomeVideoModal } from "@/components/WelcomeVideo";
import { ACTIVITIES } from "@/pages/Practise";
import { stopSpeaking } from "@/lib/speech";
import { useActions, useLearner } from "@/lib/store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Item = [to: string, label: string, icon: LucideIcon];
const LEARN: Item[] = [["/", "Home", Home], ["/today", "Today's plan", CalendarCheck], ["/levels", "Lessons", BookOpen]];
const PRACTISE: Item[] = ACTIVITIES.map(([to, name, icon]) => [to, name, icon]);
const MINE: Item[] = [["/review", "Review", RotateCcw], ["/progress", "My progress", ChartNoAxesColumn], ["/settings", "Settings", Settings]];
const MOBILE: Item[] = [LEARN[0], LEARN[2], ["/practise", "Practise", Dumbbell], MINE[0]];
const PRACTISE_PATHS = ["/practise", ...PRACTISE.map(([to]) => to)];
/** Topics live under Lessons, and every activity lives under Practise on phones. */
const inside = (to: string, path: string) => (to === "/levels" ? /^\/(levels|categories|lessons)/.test(path) : to === "/practise" ? PRACTISE_PATHS.some((p) => path.startsWith(p)) : false);

export const Logo = ({ className }: { className?: string }) => (
  <span className={cn("flex items-center gap-2.5 text-xl font-extrabold tracking-tight", className)}>
    <svg viewBox="0 0 32 28" className="h-7 w-8" aria-hidden><path d="M6 1h20a5 5 0 0 1 5 5v11a5 5 0 0 1-5 5H14l-8 6v-6a5 5 0 0 1-5-5V6a5 5 0 0 1 5-5z" className="fill-saffron" /><path d="M9 11.500h.01M13.500 8v7M18.500 5.500v12M23 9v5" stroke="#5c1035" strokeWidth="2.800" strokeLinecap="round" /></svg>SpeakWell
  </span>
);
function NavList({ onField, onNavigate }: { onField?: boolean; onNavigate?: () => void }) {
  const { state } = useLearner();
  const { pathname } = useLocation();
  const due = Object.values(state.words).filter((p) => isDue(p)).length;
  return (
    <nav aria-label={t("Main")} className="space-y-5">
      {([["Learn", LEARN], ["Practise", PRACTISE], ["You", MINE]] as const).map(([group, items]) => (
        <div key={group}>
          <p className={cn("mb-1 px-3 text-sm", onField ? "text-field-ink/70" : "text-muted")}>{t(group)}</p>
          {items.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === "/"} onClick={onNavigate} className={({ isActive }) => cn("flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold transition-colors",
              onField ? (isActive || inside(to, pathname) ? "bg-white text-[#6d1440]" : "hover:bg-field-soft") : isActive || inside(to, pathname) ? "bg-lotus text-lotus-ink" : "hover:bg-soft")}>
              <Icon className="size-5" aria-hidden />{t(label)}
              {to === "/review" && due > 0 && <span className="ml-auto rounded-md bg-saffron px-2 text-sm font-bold text-saffron-ink"><span className="sr-only">{t("Due now")}: </span>{due}</span>}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}
function LanguageSwitch({ className }: { className?: string }) {
  const { settings } = useLearner();
  const act = useActions();
  return (
    <div role="group" aria-label="Language / ភាសា" className={cn("flex w-fit rounded-xl bg-black/25 p-1", className)}>
      {(["en", "km"] as const).map((l) => <button key={l} type="button" lang={l} aria-pressed={settings.language === l} onClick={() => act.settings({ language: l })} className="min-h-10 rounded-lg px-3 text-[15px] font-semibold aria-pressed:bg-white aria-pressed:text-[#6d1440]">{l === "en" ? "English" : "ខ្មែរ"}</button>)}
    </div>
  );
}
export function Layout() {
  const { pathname, hash } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    stopSpeaking();
    const el = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (el) el.scrollIntoView(); else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return (
    <div className="lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only z-50 rounded-xl bg-saffron px-4 py-3 font-semibold text-saffron-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>{t("Skip to content")}</a>
      <aside className="krama sticky top-0 hidden h-dvh overflow-y-auto bg-field px-4 py-6 text-field-ink lg:block">
        <Logo className="mb-8 px-3" />
        <NavList onField />
        <button type="button" onClick={() => openWelcomeVideo()} className="mt-5 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 font-semibold text-field-ink/90 transition-colors hover:bg-field-soft">
          <CirclePlay className="size-5 text-saffron" aria-hidden />{t("Watch guide")}
        </button>
        <LanguageSwitch className="mt-5" />
      </aside>
      <header className="flex items-center justify-between bg-field px-4 py-3 text-field-ink lg:hidden"><Logo /><LanguageSwitch /></header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1180px] px-4 pb-32 pt-8 outline-none sm:px-8 lg:px-10 lg:pb-16 lg:pt-10"><Outlet /></main>
      <nav aria-label={t("Quick links")} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {MOBILE.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => cn("flex min-h-16 flex-col items-center justify-center gap-0.5 text-[13px] font-semibold", isActive || inside(to, pathname) ? "text-brand" : "text-muted")}><Icon className="size-6" aria-hidden />{t(label)}</NavLink>
        ))}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger className="flex min-h-16 flex-col items-center justify-center gap-0.5 text-[13px] font-semibold text-muted"><Menu className="size-6" aria-hidden />{t("More")}</DialogTrigger>
          <DialogContent title={t("Menu")} side>
            <div className="mt-6">
              <NavList onNavigate={() => setOpen(false)} />
              <button type="button" onClick={() => { setOpen(false); openWelcomeVideo(); }} className="mt-5 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 font-semibold text-brand transition-colors hover:bg-soft">
                <CirclePlay className="size-5" aria-hidden />{t("Watch guide")}
              </button>
            </div>
          </DialogContent>
        </Dialog>
      </nav>
      <WelcomeVideoModal />
    </div>
  );
}
