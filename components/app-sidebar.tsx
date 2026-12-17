"use client"

import type * as React from "react"
import { authClient } from "@/lib/auth-client"
import { useAppMode } from "@/components/app-mode-provider"
import {
  BarChart3,
  BedDouble,
  Building,
  Calendar,
  CreditCard,
  FileText,
  Home,
  Settings,
  Users,
} from "lucide-react"

import { NavMain } from "./nav-main"
import { NavUser } from "./nav-user"
import { PropertySwitcher } from "./property-switcher"
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarRail } from "@/components/ui/sidebar"

const getNavMain = (isBusiness: boolean) => [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: Home,
      isActive: true,
    },
    {
      title: isBusiness ? "Businesses" : "Properties",
      url: "/dashboard/properties",
      icon: Building,
      items: isBusiness ? [
        {
          title: "All Businesses",
          url: "/dashboard/properties",
        },
        {
          title: "Add Business",
          url: "/dashboard/properties/add",
        },
      ] : [
        {
          title: "All Properties",
          url: "/dashboard/properties",
        },
        {
          title: "Add Property",
          url: "/dashboard/properties/add",
        },
        {
          title: "Property Types",
          url: "/dashboard/properties/types",
        },
      ],
    },
    ...(!isBusiness
      ? [{
          title: "Folio",
          url: "/dashboard/folios/edit",
          icon: FileText,
          items: [
            {
              title: "New Folio",
              url: "/dashboard/folios/new",
            },
            {
              title: "Edit Folio",
              url: "/dashboard/folios/edit",
            },
          ],
        }]
      : []),
    {
      title: isBusiness ? "Sales" : "Rooms",
      url: "/dashboard/rooms",
      icon: isBusiness ? CreditCard : BedDouble,
      items: isBusiness ? [
        {
          title: "All Sales",
          url: "/dashboard/rooms",
        },
        {
          title: "Add Sale",
          url: "/dashboard/rooms/add",
        },
      ] : [
        {
          title: "All Rooms",
          url: "/dashboard/rooms",
        },
        {
          title: "Add Room",
          url: "/dashboard/rooms/add",
        },
        {
          title: "Room Types",
          url: "/dashboard/rooms/types",
        },
        {
          title: "Availability",
          url: "/dashboard/rooms/availability",
        },
      ],
    },
    {
      title: "Bookings",
      url: "/dashboard/bookings",
      icon: Calendar,
      items: isBusiness ? [
        {
          title: "All Bookings",
          url: "/dashboard/bookings",
        },
        {
          title: "New Booking",
          url: "/dashboard/bookings/new",
        },
        {
          title: "Calendar",
          url: "/dashboard/bookings/calendar",
        },
      ] : [
        {
          title: "All Bookings",
          url: "/dashboard/bookings",
        },
        {
          title: "New Booking",
          url: "/dashboard/bookings/new",
        },
        {
          title: "Calendar",
          url: "/dashboard/bookings/calendar",
        },
        {
          title: "Check-in/out",
          url: "/dashboard/bookings/checkin",
        },
      ],
    },
    {
      title: isBusiness ? "Customers" : "Guests",
      url: "/dashboard/guests",
      icon: Users,
      items: [
        {
          title: isBusiness ? "All Customers" : "All Guests",
          url: "/dashboard/guests",
        },
        {
          title: isBusiness ? "Add Customer" : "Add Guest",
          url: "/dashboard/guests/add",
        },
      ],
    },
    {
      title: "Payments",
      url: "/dashboard/payments",
      icon: CreditCard,
      items: [
        {
          title: "All Payments",
          url: "/dashboard/payments",
        },
        {
          title: "New Payment",
          url: "/dashboard/payments/new",
        },
        {
          title: "Invoices",
          url: "/dashboard/payments/invoices",
        },
      ],
    },
    {
      title: "Reports",
      url: "/dashboard/reports",
      icon: BarChart3,
      items: isBusiness ? [
        {
          title: "Revenue",
          url: "/dashboard/reports/revenue",
        },
        {
          title: "Customer Statistics",
          url: "/dashboard/reports/guests",
        },
      ] : [
        {
          title: "Occupancy",
          url: "/dashboard/reports/occupancy",
        },
        {
          title: "Revenue",
          url: "/dashboard/reports/revenue",
        },
        {
          title: isBusiness ? "Customer Statistics" : "Guest Statistics",
          url: "/dashboard/reports/guests",
        },
      ],
    },
    {
      title: "Settings",
      url: "/dashboard/settings",
      icon: Settings,
      items: [
        {
          title: "General",
          url: "/dashboard/settings?tab=general",
        },
        {
          title: "Users",
          url: "/dashboard/settings?tab=users",
        },
        {
          title: "Taxes & Fees",
          url: "/dashboard/settings?tab=taxes",
        },
        {
          title: "Payment Methods",
          url: "/dashboard/settings?tab=payment-methods",
        },
      ],
    },
]

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { data: session } = authClient.useSession()
  const { mode } = useAppMode()

  const data = { navMain: getNavMain(mode === "business") }
  const userData = {
    name: session?.user?.name || "Account",
    email: session?.user?.email || "",
    avatar: session?.user?.image || "/avatars/user.jpg",
  }

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <PropertySwitcher />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={userData} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
