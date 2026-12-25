import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
export const percent = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** Browser storage can be blocked or full, so every access is guarded. */
export const storage = {
  get<T>(key: string): T | null { try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : null; } catch { return null; } },
  set(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
  remove(key: string) { try { localStorage.removeItem(key); } catch { /* nothing to remove */ } },
};
