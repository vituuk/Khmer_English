/** "I'm completely *exhausted* today." -> parts, so the UI can highlight or blank the target. */
export function splitExample(example: string) {
  return example.split("*").map((text, i) => ({ text, target: i % 2 === 1 })).filter((p) => p.text);
}
export const plainExample = (e: string) => e.replaceAll("*", "");
export const targetOf = (e: string) => splitExample(e).filter((p) => p.target).map((p) => p.text).join(" ");
/** What the text-to-speech voice should read. */
export const speakable = (term: string) => term.replace(/\.\.\./g, "").replace(/,$/, "").trim();
export const normalise = (s: string) =>
  s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' -]/g, " ").replace(/\s+/g, " ").trim();
/** Lowercases a sentence-initial target, so a capital letter does not give the answer away. */
export const optionText = (e: string) => { const x = targetOf(e); return /^I(?![a-z])/.test(x) ? x : x[0].toLowerCase() + x.slice(1); };
