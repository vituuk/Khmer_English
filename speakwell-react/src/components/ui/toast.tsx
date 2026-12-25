import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

type Toast = { id: number; text: string; tone: "info" | "error" };
let items: Toast[] = [];
let n = 0;
const subs = new Set<() => void>();
const set = (v: Toast[]) => { items = v; subs.forEach((s) => s()); };
export function toast(text: string, tone: Toast["tone"] = "info") {
  const id = ++n;
  set([...items.filter((t) => t.text !== text).slice(-1), { id, text, tone }]);
  setTimeout(() => set(items.filter((t) => t.id !== id)), tone === "error" ? 6000 : 2600);
}
export function Toaster() {
  const list = useSyncExternalStore((s) => { subs.add(s); return () => { subs.delete(s); }; }, () => items);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col items-center gap-2 lg:bottom-6">
      {list.map((t) => <p key={t.id} className={cn("rounded-xl px-5 py-3 font-semibold shadow-lg", t.tone === "error" ? "bg-bad text-bg" : "bg-ink text-bg")}>{t.text}</p>)}
    </div>
  );
}
