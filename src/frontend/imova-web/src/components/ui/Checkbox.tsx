import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

// The site's checkbox box: 20 px, soft corners, navy (ink-950) when ticked, the tick drawn in as a
// stroke. A real <input type="checkbox"> (appearance-none) underneath, so forms, keyboard and screen
// readers work as with the native one. Hover darkens the border of the nearest `group` (the row).
export function CheckboxControl({ className, ...props }: ComponentPropsWithoutRef<"input">) {
  return (
    <span className={cn("relative flex h-5 w-5 shrink-0", className)}>
      <input
        type="checkbox"
        className="peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-[6px] border-[1.5px] border-ink-300 bg-white transition-colors group-hover:border-ink-500 checked:border-ink-950 checked:bg-ink-950 group-hover:checked:border-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:ring-offset-1 disabled:cursor-default disabled:opacity-60"
        {...props}
      />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="white"
        strokeWidth="3"
        aria-hidden
        className="pointer-events-none absolute inset-0 m-auto h-3.5 w-3.5 [stroke-dasharray:24] [stroke-dashoffset:24] transition-[stroke-dashoffset] delay-50 duration-200 ease-out peer-checked:[stroke-dashoffset:0] motion-reduce:transition-none"
      >
        <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

// A checkbox with its label; the label turns darker while ticked.
export function Checkbox({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"input"> & { children: ReactNode }) {
  return (
    <label className={cn("group flex cursor-pointer items-start gap-2.5 text-sm text-ink-600 has-[:checked]:text-ink-950", className)}>
      <CheckboxControl {...props} />
      <span>{children}</span>
    </label>
  );
}
