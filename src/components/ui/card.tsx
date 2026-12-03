import * as React from "react"
import { cn } from "cn"
import * as Slot from "@radix-ui/react-slot"

// A paper panel. `asChild` keeps the semantic element (section, article, aside).
function Card({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div"
  return (
    <Comp
      data-slot="card"
      className={cn("rounded-3xl border border-[var(--line)] bg-[var(--paper)]", className)}
      {...props}
    />
  )
}

export { Card }
