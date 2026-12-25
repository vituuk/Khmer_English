import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;
export function DialogContent({ title, description, side, className, children }: { title: string; description?: string; side?: boolean; className?: string; children: ReactNode }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px]" />
      <D.Content {...(description ? {} : { "aria-describedby": undefined })} className={cn("fixed z-50 overflow-y-auto bg-surface p-6 text-ink shadow-2xl", side ? "inset-y-0 left-0 w-72 max-w-[85vw]" : "left-1/2 top-1/2 max-h-[92dvh] w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl", className)}>
        <D.Title className="pr-10 text-xl font-bold">{title}</D.Title>
        {description && <D.Description className="mt-2 text-muted">{description}</D.Description>}
        <D.Close aria-label="Close" className="absolute right-4 top-4 grid size-11 place-items-center rounded-xl hover:bg-soft"><X className="size-5" /></D.Close>
        {children}
      </D.Content>
    </D.Portal>
  );
}
