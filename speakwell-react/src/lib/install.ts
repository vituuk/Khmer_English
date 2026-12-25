import { useSyncExternalStore } from "react";

/** Chrome and Edge offer an install prompt. Keep it until the learner presses our button. */
type Prompt = Event & { prompt(): Promise<unknown> };
let saved: Prompt | null = null;
const subs = new Set<() => void>();
const set = (p: Prompt | null) => { saved = p; subs.forEach((s) => s()); };
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); set(e as Prompt); });
addEventListener("appinstalled", () => set(null));
export function useInstall() {
  const p = useSyncExternalStore((s) => { subs.add(s); return () => { subs.delete(s); }; }, () => saved);
  return p && (async () => { await p.prompt(); set(null); });
}
/** Makes lessons work offline. Only in the built site, on https or localhost. */
export function registerOffline() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  addEventListener("load", async () => {
    try {
      await navigator.serviceWorker.register("./sw.js");
      const reg = await navigator.serviceWorker.ready;
      // The first visit loaded these before the worker existed, so ask it to keep them.
      const urls = ["./", ...performance.getEntriesByType("resource").map((r) => r.name).filter((u) => u.startsWith(location.origin))];
      reg.active?.postMessage({ type: "keep", urls });
    } catch { /* the site still works online */ }
  });
}
