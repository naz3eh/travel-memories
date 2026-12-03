"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import * as LabelPrimitive from "@radix-ui/react-label"

const labelVariants = cva("", {
  variants: {
    variant: {
      default: "",
      // Small-caps mono field label used above form inputs.
      field: "font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]",
    },
  },
  defaultVariants: { variant: "default" },
})

function Label({
  className,
  variant,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root> & VariantProps<typeof labelVariants>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(labelVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Label }
