import { Drama, Dumbbell, Headphones, MessagesSquare, PenLine, SquareStack, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { PageTitle } from "@/components/shared";
import { t } from "@/lib/i18n";

export const ACTIVITIES: [to: string, name: string, icon: LucideIcon, about: string][] = [
  ["/listening", "Listening", Headphones, "Learn a whole lesson by ear"],
  ["/speaking", "Speaking", MessagesSquare, "Repeat sentences and answer questions"],
  ["/writing", "Writing", PenLine, "Write full lesson sentences"],
  ["/flashcards", "Flashcards", SquareStack, "Turn cards and test your memory"],
  ["/quiz", "Quiz", Dumbbell, "Prove which words you know"],
  ["/role-play", "Role-play", Drama, "Act out a real conversation"],
];
export const PractisePage = () => (
  <>
    <PageTitle title={t("Practise")}>{t("Choose how you want to learn today.")}</PageTitle>
    <ul className="grid gap-3 sm:grid-cols-2">{ACTIVITIES.map(([to, name, Icon, about]) => <li key={to}><Link to={to} className="group flex h-full items-center gap-4 rounded-2xl border border-line p-5 transition-colors hover:border-brand"><span className="bubble-a grid size-14 shrink-0 place-items-center bg-lotus text-lotus-ink"><Icon className="size-7" aria-hidden /></span><span><b className="text-xl group-hover:text-brand">{t(name)}</b><br /><span className="text-muted">{t(about)}</span></span></Link></li>)}</ul>
  </>
);
