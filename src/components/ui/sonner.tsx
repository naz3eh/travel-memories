"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"
import { usePassports } from "@/lib/passport-store"

// Follows the app's day/night toggle rather than next-themes.
const Toaster = ({ ...props }: ToasterProps) => {
  const { themeMode } = usePassports()

  return (
    <Sonner
      theme={themeMode === "night" ? "dark" : "light"}
      position="bottom-right"
      richColors
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--paper)",
          "--normal-text": "var(--ink)",
          "--normal-border": "var(--line)",
          "--error-bg": "var(--paper)",
          "--error-text": "var(--ink)",
          "--error-border": "var(--coral)",
          "--success-bg": "var(--paper)",
          "--success-text": "var(--ink)",
          "--success-border": "var(--line)",
          "--border-radius": "1rem",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "font-sans text-xs shadow-xl",
          actionButton: "font-mono-code uppercase bg-transparent! text-[var(--coral)]! hover:underline",
          cancelButton: "font-mono-code uppercase bg-transparent! text-[var(--ink-soft)]! hover:underline",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
