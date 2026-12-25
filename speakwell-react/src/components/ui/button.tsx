import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-brand text-brand-ink hover:bg-brand/90",
        accent: "bg-saffron text-saffron-ink hover:bg-saffron/85",
        outline: "border-2 border-line bg-surface text-ink hover:border-brand",
        soft: "bg-lotus text-lotus-ink hover:bg-lotus/75",
        ghost: "text-ink hover:bg-soft",
        danger: "border-2 border-bad text-bad hover:bg-bad-soft",
      },
      size: { default: "min-h-11 px-5 py-2", lg: "min-h-13 px-7 text-lg", sm: "min-h-11 px-3.5 text-[15px]", icon: "size-11" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
type Props = ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean };
export function Button({ className, variant, size, asChild, ...props }: Props) {
  const Comp = asChild ? Slot : "button";
  return <Comp {...(asChild ? {} : { type: props.type ?? "button" })} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
