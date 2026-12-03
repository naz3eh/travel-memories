import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// Variants reproduce the site's existing buttons; sizes only adjust spacing.
const buttonVariants = cva(
  "inline-flex items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Former .journal-button: the hero pill.
        journal:
          "gap-6 rounded-[40px] bg-[var(--hero-button)] font-sans text-[12px] leading-[1.5] font-semibold text-[var(--hero-button-ink)] shadow-[0_5px_14px_#6d463316] transition-transform duration-300 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0",
        accent:
          "gap-1.5 rounded-full bg-[var(--coral)] text-xs font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)]",
        outline:
          "gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]",
        mono:
          "font-mono-code gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper)] text-[11px] uppercase tracking-[0.1em] text-[var(--ink)]",
        link: "underline underline-offset-4",
      },
      size: {
        default: "",
        hero: "min-h-12 px-[25px] py-3.5 max-[399px]:gap-3.5 max-[399px]:px-[21px] max-[399px]:py-[13px]",
        compact: "min-h-11 gap-2 px-[18px] py-2.5 whitespace-nowrap",
        sm: "px-4 py-2",
        lg: "w-full py-3 text-sm",
        icon: "p-2",
        touch: "min-h-11",
      },
    },
    defaultVariants: {
      variant: "journal",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "journal",
  size = variant === "journal" ? "hero" : "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}

export { Button, buttonVariants }
