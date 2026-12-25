import * as ProgressPrimitive from "@radix-ui/react-progress";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ComponentProps, HTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => <div className={cn("rounded-2xl border border-line bg-surface p-5 sm:p-6", className)} {...p} />;

export function Badge({ className, tone = "plain", ...p }: HTMLAttributes<HTMLSpanElement> & { tone?: "plain" | "level" | "warn" }) {
  const tones = { plain: "bg-soft text-muted", level: "bg-lotus text-lotus-ink", warn: "bg-saffron-soft text-ink" };
  return <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-sm font-semibold", tones[tone], className)} {...p} />;
}
export function Progress({ value, label, className, onField }: { value: number; label: string; className?: string; onField?: boolean }) {
  return (
    <ProgressPrimitive.Root value={value} aria-label={label} className={cn("h-2.5 w-full overflow-hidden rounded-full", onField ? "bg-white/20" : "bg-lotus", className)}>
      <ProgressPrimitive.Indicator className={cn("h-full rounded-full transition-[width] duration-500", onField ? "bg-saffron" : "bg-brand")} style={{ width: `${value}%` }} />
    </ProgressPrimitive.Root>
  );
}
export const Switch = (p: ComponentProps<typeof SwitchPrimitive.Root>) => (
  <SwitchPrimitive.Root {...p} className="relative h-7 w-12 shrink-0 rounded-full bg-muted/50 transition-colors data-[state=checked]:bg-brand">
    <SwitchPrimitive.Thumb className="block size-5 translate-x-1 rounded-full bg-bg transition-transform data-[state=checked]:translate-x-6" />
  </SwitchPrimitive.Root>
);
export const Tabs = TabsPrimitive.Root;
export const TabsContent = TabsPrimitive.Content;
export const TabsList = (p: ComponentProps<typeof TabsPrimitive.List>) => <TabsPrimitive.List {...p} className={cn("mb-6 flex gap-1 overflow-x-auto border-b border-line", p.className)} />;
export const TabsTrigger = (p: ComponentProps<typeof TabsPrimitive.Trigger>) => (
  <TabsPrimitive.Trigger {...p} className="min-h-11 shrink-0 border-b-[3px] border-transparent px-4 font-semibold text-muted data-[state=active]:border-brand data-[state=active]:text-ink" />
);
const field = "min-h-11 w-full rounded-xl border-2 border-line bg-surface px-3.5 py-2 text-base text-ink placeholder:text-muted focus-visible:border-brand";
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input className={cn(field, className)} {...p} />;
export const Textarea = ({ className, ...p }: ComponentProps<"textarea">) => <textarea className={cn(field, "min-h-32", className)} {...p} />;
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select className={cn(field, className)} {...p} />;
