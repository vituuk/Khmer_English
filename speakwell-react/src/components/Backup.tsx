import { useRef, useState } from "react";
import { localDay, makeBackup, readBackup } from "@/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/basics";
import { toast } from "@/components/ui/toast";
import { getLang, t } from "@/lib/i18n";
import { useActions, useLearner } from "@/lib/store";

/** Saves everything to a file or the clipboard, and loads it again on any device. */
export function Backup() {
  const { state } = useLearner();
  const act = useActions();
  const file = useRef<HTMLInputElement>(null);
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState("");
  const [found, setFound] = useState<ReturnType<typeof readBackup>>(null);
  const download = () => {
    const url = URL.createObjectURL(new Blob([makeBackup(state)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `speakwell-backup-${localDay()}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(makeBackup(state)); toast(t("Backup copied. Paste it somewhere safe, such as a message to yourself.")); }
    catch { toast(t("Copying is blocked here. Download the file instead."), "error"); }
  };
  const load = (raw: string) => {
    const b = readBackup(raw);
    if (!b) return toast(t("That isn't a SpeakWell backup. Choose the file you saved here."), "error");
    setPaste(false); setText(""); setFound(b);
  };
  const n = found ? Object.values(found.state.words).filter((p) => p.learnedAt).length : 0;
  return (
    <section aria-labelledby="backup" className="border-b border-line py-6">
      <h2 id="backup" className="text-lg font-semibold">{t("Backup")}</h2>
      <p className="mb-4 text-muted">{t("Your progress lives in this browser. Save a copy before you change phones or clear your browser.")}</p>
      <div className="flex flex-wrap gap-2.5">
        <Button onClick={download}>{t("Download backup")}</Button><Button variant="outline" onClick={copy}>{t("Copy backup")}</Button>
        <Button variant="outline" onClick={() => file.current?.click()}>{t("Restore from file")}</Button><Button variant="ghost" onClick={() => setPaste(true)}>{t("Paste a backup")}</Button>
        <input ref={file} type="file" accept=".json,application/json" className="hidden" aria-label={t("Restore from file")} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) load(await f.text()); }} />
      </div>
      <Dialog open={paste} onOpenChange={setPaste}><DialogContent title={t("Paste a backup")}><Textarea id="paste" aria-label={t("Backup text")} value={text} onChange={(e) => setText(e.target.value)} className="mt-4" /><Button className="mt-4" disabled={!text.trim()} onClick={() => load(text)}>{t("Continue")}</Button></DialogContent></Dialog>
      <Dialog open={!!found} onOpenChange={(o) => { if (!o) setFound(null); }}><DialogContent title={t("Restore this backup?")} description={`${found?.savedAt ? `${new Date(found.savedAt).toLocaleDateString(getLang() === "km" ? "km-KH-u-nu-latn" : "en-GB")}. ` : ""}${t("{n} words learned", { n })}. ${t("It replaces the progress in this browser now.")}`}>
        <div className="mt-6 flex flex-wrap gap-2.5"><Button onClick={() => { if (found) act.restore(found.state); setFound(null); toast(t("Backup restored")); }}>{t("Restore")}</Button><Button variant="outline" onClick={() => setFound(null)}>{t("Keep what I have")}</Button></div>
      </DialogContent></Dialog>
    </section>
  );
}
