"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Building, ChevronsUpDown, Home, Hotel, Plus } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"
import { useAppMode } from "@/components/app-mode-provider"

type PropertyRecord = {
  id: string
  name: string
  type: string
}

type PropertyResponse = {
  properties?: PropertyRecord[]
  error?: string
}

export function PropertySwitcher() {
  const { isMobile } = useSidebar()
  const { mode } = useAppMode()
  const isBusiness = mode === "business"
  const router = useRouter()
  const [properties, setProperties] = React.useState<PropertyRecord[]>([])
  const [activePropertyId, setActivePropertyId] = React.useState<string | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState("")
  const loadRequestId = React.useRef(0)

  const loadProperties = React.useCallback(async () => {
    const requestId = ++loadRequestId.current
    setIsLoading(true)
    setError("")

    try {
      const response = await fetch("/api/properties")
      const result: PropertyResponse = await response.json()
      if (!response.ok) {
        throw new Error(result.error || "Failed to load properties")
      }
      const propertyList = result.properties
      if (!Array.isArray(propertyList)) {
        throw new Error("The property list could not be read")
      }

      if (requestId === loadRequestId.current) {
        setProperties(propertyList)
        setActivePropertyId((current) =>
          propertyList.some((property) => property.id === current)
            ? current
            : propertyList[0]?.id ?? null,
        )
      }
    } catch (loadError) {
      if (requestId === loadRequestId.current) {
        setError(loadError instanceof Error ? loadError.message : "Failed to load properties")
      }
    } finally {
      if (requestId === loadRequestId.current) setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void loadProperties()
  }, [loadProperties])

  const activeProperty = properties.find((property) => property.id === activePropertyId)
  const PropertyIcon =
    activeProperty?.type === "hotel" ? Hotel : activeProperty?.type === "villa" ? Home : Building

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu onOpenChange={(open) => {
          if (open) void loadProperties()
        }}>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <PropertyIcon className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">
                  {activeProperty?.name ?? (isLoading
                    ? `Loading ${isBusiness ? "businesses" : "properties"}...`
                    : `No ${isBusiness ? "businesses" : "properties"} yet`)}
                </span>
                <span className="truncate text-xs">
                  {activeProperty ? (isBusiness ? "Business" : activeProperty.type) : (error || `Add a ${isBusiness ? "business" : "property"} to get started`)}
                </span>
              </div>
              <ChevronsUpDown className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              {isBusiness ? "Businesses" : "Properties"}
            </DropdownMenuLabel>
            {properties.map((property) => (
              <DropdownMenuItem
                key={property.id}
                onSelect={() => setActivePropertyId(property.id)}
                className="gap-2 p-2"
              >
                <div className="flex size-6 items-center justify-center rounded-sm border">
                  <Building className="size-4 shrink-0" />
                </div>
                {property.name}
              </DropdownMenuItem>
            ))}
            {!isLoading && !error && properties.length === 0 && (
              <DropdownMenuItem disabled>No {isBusiness ? "businesses" : "properties"} found</DropdownMenuItem>
            )}
            {error && <DropdownMenuItem disabled>{error}</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="gap-2 p-2"
              onSelect={() => router.push("/dashboard/properties/add")}
            >
              <div className="flex size-6 items-center justify-center rounded-md border bg-background">
                <Plus className="size-4" />
              </div>
              <div className="font-medium">Add {isBusiness ? "business" : "property"}</div>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
