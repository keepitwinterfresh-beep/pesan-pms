"use client"

import * as React from "react"

export type AppMode = "business" | "hotel"

type AppModeContextValue = {
  mode: AppMode | null
  isReady: boolean
  setMode: (mode: AppMode | null) => void
}

const AppModeContext = React.createContext<AppModeContextValue | null>(null)
const STORAGE_KEY = "p2l-ams-app-mode"

export function AppModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeValue] = React.useState<AppMode | null>(null)
  const [isReady, setIsReady] = React.useState(false)

  React.useEffect(() => {
    const storedMode = window.localStorage.getItem(STORAGE_KEY)
    if (storedMode === "hotel" || storedMode === "business") {
      setModeValue(storedMode)
    }
    setIsReady(true)
  }, [])

  const setMode = React.useCallback((nextMode: AppMode | null) => {
    if (nextMode) {
      window.localStorage.setItem(STORAGE_KEY, nextMode)
    } else {
      window.localStorage.removeItem(STORAGE_KEY)
    }
    setModeValue(nextMode)
  }, [])

  const value = React.useMemo(
    () => ({ mode, isReady, setMode }),
    [mode, isReady, setMode],
  )

  return <AppModeContext.Provider value={value}>{children}</AppModeContext.Provider>
}

export function useAppMode() {
  const context = React.useContext(AppModeContext)
  if (!context) {
    throw new Error("useAppMode must be used within AppModeProvider")
  }
  return context
}
