import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva("rounded-full", {
  variants: {
    variant: {
      default: "font-mono-code bg-[var(--ink)] px-2.5 py-1 text-[10.5px] uppercase tracking-[0.1em] text-[var(--paper)]",
      // Label laid over a photo.
      overlay: "font-mono-code bg-[var(--scrim)]/90 px-2.5 py-1 text-[10.5px] uppercase tracking-[0.12em] text-[#FCF8F2]",
      count: "bg-[var(--paper)] px-2 py-0.5 text-[10px] text-[var(--ink)]",
    },
  },
  defaultVariants: { variant: "default" },
})

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
