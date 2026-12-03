import * as React from "react"
import { cn } from "cn"

// The form-field look used across the app's modals and forms.
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "w-full min-w-0 rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2.5 text-sm text-[var(--ink)]",
        className
      )}
      {...props}
    />
  )
}

export { Input }
