import type { Feedback, Word } from "./types";
import { normalise, targetOf } from "./text";

const LINKERS = ["because", "but", "so", "although", "though", "when", "if", "while", "then", "also", "after", "before", "that said", "actually", "especially", "however", "until", "which", "who"];
const FILLERS = ["um", "uh", "er", "erm", "umm", "uhh"];
/** Slips that are common for Khmer speakers. Only patterns that are wrong in almost every context. */
const SLIPS: [RegExp, string][] = [
  [/\bi am agree\b|\bi'm agree\b/, 'Say "I agree", without "am".'],
  [/\bi have \d+ years?\b(?! of)/, 'For age, say "I\'m 20" or "I\'m 20 years old", not "I have 20 years".'],
  [/\bi very (like|love|want|enjoy)\b/, 'Say "I really like it", not "I very like it".'],
  [/\b(he|she|it) (don't|go|have|like|want|need|work|live) (?!to be)/, 'After he, she or it, add an "s": "she works", "he doesn\'t".'],
  [/\bmore better\b/, 'Say "better" or "much better", not "more better".'],
  [/\b(yesterday|last (week|night|year|month)),? i (go|eat|see|have|buy|come|take|meet)\b/, 'You are talking about the past, so use a past verb: "Yesterday, I went...".'],
  [/\b(enjoy|avoid) to\b/, 'Use an "-ing" verb after "enjoy" and "avoid": "I enjoy cooking".'],
  [/\bdiscuss about\b/, 'Say "discuss it", without "about".'],
  [/\bmarried with\b/, 'Say "married to", not "married with".'],
  [/\ba lot of (homeworks|informations|advices|equipments)\b/, 'Words like "homework", "information" and "advice" have no plural "s".'],
];
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

const IRREGULAR: Record<string, string> = {
  wake: "woke woken", get: "got gotten getting", take: "took taken taking", have: "had has having", go: "went gone goes", make: "made making", do: "did done does",
  grow: "grew grown", see: "saw seen", catch: "caught", feel: "felt", sleep: "slept", give: "gave given giving", cut: "cutting", set: "setting", find: "found",
  say: "said", let: "letting", hold: "held", hang: "hung", keep: "kept", lose: "lost losing", meet: "met", fall: "fell fallen", run: "ran running", break: "broke broken",
  come: "came coming", deal: "dealt", put: "putting", bring: "brought", cost: "costing", learn: "learnt", hit: "hitting", beat: "beating", read: "reading", strike: "struck striking",
  think: "thought", stand: "stood", freeze: "froze frozen freezing", quit: "quitting", pay: "paid", speak: "spoke spoken", lend: "lent", be: "am is are was were been being", drop: "dropped dropping",
};
const inflect = (v: string) => {
  const forms = new Set([v, `${v}s`, `${v}es`, `${v}ed`, `${v}d`, `${v}ing`, v.replace(/e$/, "ing"), v.replace(/y$/, "ies"), v.replace(/y$/, "ied"), ...(IRREGULAR[v]?.split(" ") ?? [])]);
  return `(?:${[...forms].join("|")})`;
};
const OWNERS = "(?:my|your|his|her|its|our|their)", SELVES = "(?:myself|yourself|himself|herself|itself|ourselves|yourselves|themselves)";
const flexible = (w: string) => (w === "my" || w === "your" ? OWNERS : w === "yourself" ? SELVES : w === "you're" ? "(?:you're|he's|she's|they're|you are|he is|she is|they are)" : w);
/** Matches a term in real use: "wake up" also finds "woke me up", and "change my mind" finds "changed her mind". */
function termPattern(form: string) {
  const [first, ...rest] = form.split(" ");
  const object = rest.length ? "(?: (?:it|them|him|her|me|you|us|that|this|my|your))?" : "";
  return new RegExp(`(?:^| )${inflect(first)}${object}${rest.map((r) => ` ${flexible(r)}`).join("")}(?= |$)`);
}
export function wordsUsed(answer: string, words: Word[]) {
  const text = normalise(answer);
  // "I'm into" should match "be into".
  const full = text.replace(/\b(i)'m\b/g, "$1 am").replace(/(\w)'re\b/g, "$1 are").replace(/\b(he|she|it|that|who|what|there)'s\b/g, "$1 is").replace(/(\w)'ve\b/g, "$1 have").replace(/(\w)'d better\b/g, "$1 had better");
  return words.filter((w) => [w.term, targetOf(w.example)].map(normalise).some((f) => f.length > 2 && (termPattern(f).test(text) || termPattern(f).test(full))));
}
export const findSlips = (text: string) => SLIPS.filter(([re]) => re.test(normalise(text))).map(([, tip]) => tip);

/** A rule-based check that works offline. It counts and matches; it does not understand meaning. */
export function basicFeedback(answer: string, words: Word[], seconds?: number): Feedback {
  const text = normalise(answer);
  const tokens = text.split(" ").filter(Boolean);
  const used = wordsUsed(answer, words);
  const linkers = LINKERS.filter((l) => ` ${text} `.includes(` ${l} `));
  const fillers = tokens.filter((t) => FILLERS.includes(t)).length;
  const slips = findSlips(answer);
  const variety = tokens.length ? new Set(tokens).size / tokens.length : 0;
  const wpm = seconds && seconds > 3 ? tokens.length / (seconds / 60) : null;

  const length = Math.min(tokens.length / 35, 1);
  let fluency = 30 + length * 60 - fillers * 5;
  if (wpm !== null) fluency += wpm < 60 ? -15 : 10;
  const structure = 35 + Math.min(linkers.length, 3) * 15 + Math.min(tokens.length / 20, 1) * 20 - slips.length * 15 - (variety < 0.45 ? 10 : 0);

  const tips = [...slips];
  if (tokens.length < 12) tips.push("Say a little more. Add a reason with \"because\" or give an example.");
  if (used.length < 2) {
    const next = words.filter((w) => !used.includes(w)).slice(0, 2).map((w) => `"${w.term}"`).join(" or ");
    tips.push(`Try to use ${used.length ? "one more" : "a"} lesson expression, such as ${next}.`);
  }
  if (!linkers.length && tokens.length >= 12) tips.push('Join your ideas with "because", "but" or "so".');
  if (fillers > 2) tips.push('A short silence is fine. It sounds calmer than "um".');
  if (wpm !== null && wpm < 60) tips.push("Try the same answer again. It will come out faster the second time.");
  if (!tips.length) tips.push("Good answer. Now say it again without looking at the words.");

  return {
    vocabulary: tokens.length ? clamp(25 + used.length * 25) : 0,
    fluency: tokens.length ? clamp(fluency) : 0,
    structure: tokens.length ? clamp(structure) : 0,
    usedWords: used.map((w) => w.term), tips: tips.slice(0, 3),
  };
}

export const overall = (f: Feedback) => Math.round((f.vocabulary + f.fluency + f.structure) / 3);
