"use client"

import { Building2, Hotel } from "lucide-react"
import { useAppMode } from "@/components/app-mode-provider"

export function AppModeSelector() {
  const { setMode } = useAppMode()

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-10">
      <div className="w-full max-w-3xl space-y-8">
        <div className="text-center">
          <p className="text-sm font-semibold text-primary">P2L AMS</p>
          <h1 className="mt-2 text-3xl font-bold">Choose your setup</h1>
          <p className="mt-2 text-muted-foreground">
            Select how you want P2L AMS to be organized on this computer.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setMode("hotel")}
            className="rounded-xl border bg-background p-6 text-left transition-colors hover:border-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Hotel className="h-8 w-8 text-primary" />
            <h2 className="mt-4 text-xl font-semibold">Hotel</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Manage properties, rooms, guests, and bookings.
            </p>
          </button>
          <button
            type="button"
            onClick={() => setMode("business")}
            className="rounded-xl border bg-background p-6 text-left transition-colors hover:border-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Building2 className="h-8 w-8 text-primary" />
            <h2 className="mt-4 text-xl font-semibold">Business</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Use customers instead of guests and sales instead of rooms.
            </p>
          </button>
        </div>
      </div>
    </main>
  )
}
