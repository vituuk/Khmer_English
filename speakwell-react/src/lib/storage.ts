import { cleanState, type LearnerState } from "@/shared";
import { storage } from "./utils";

const KEY = "speakwell.guest.v1";

/** Everything the learner does is saved in this browser. */
export function loadState(): LearnerState {
  const saved = storage.get<Partial<LearnerState>>(KEY);
  // Light became the default. Move people off the old default once; choosing "Match my device" later still sticks.
  if (!storage.get("speakwell.lightDefault")) {
    if (saved?.settings?.theme === "system") { saved.settings.theme = "light"; storage.set(KEY, saved); }
    storage.set("speakwell.lightDefault", true);
  }
  const state = cleanState(saved);
  if (!saved?.settings?.language && navigator.language?.startsWith("km")) state.settings.language = "km";
  return state;
}
export const saveState = (s: LearnerState) => storage.set(KEY, s);
