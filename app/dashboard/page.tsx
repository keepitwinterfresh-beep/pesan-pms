"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
import {
  BedDouble,
  Building,
  Calendar,
  CreditCard,
  DollarSign,
  Home,
  Hotel,
  Percent,
  Users
} from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAppMode } from "@/components/app-mode-provider";

const revenueData: { name: string; revenue: number }[] = [];
const occupancyData: { name: string; occupancy: number }[] = [];
const bookingSourceData: { name: string; value: number }[] = [];

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042'];

type PropertySummary = {
  id: string;
  name: string;
  type: string;
  address: string;
  city: string;
  country: string;
  roomCount: number;
};

const recentBookings: {
  id: string;
  guest: string;
  property: string;
  room: string;
  checkIn: string;
  status: string;
  amount: number;
}[] = [];

const upcomingCheckIns: { id: string; guest: string; property: string; room: string; date: string }[] = [];
const upcomingCheckOuts: { id: string; guest: string; property: string; room: string; date: string }[] = [];

export default function DashboardPage() {
  const { mode } = useAppMode();
  const isBusiness = mode === "business";
  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [propertiesError, setPropertiesError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProperties() {
      try {
        const response = await fetch("/api/properties");
        const result: { properties?: PropertySummary[]; error?: string } = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Failed to load properties");
        }
        if (!cancelled) setProperties(result.properties || []);
      } catch (error) {
        if (!cancelled) {
          setPropertiesError(error instanceof Error ? error.message : "Failed to load properties");
        }
      } finally {
        if (!cancelled) setPropertiesLoading(false);
      }
    }

    void loadProperties();
    return () => {
      cancelled = true;
    };
  }, []);

  // Get status counts for badges
  const getStatusColor = (status: string) => {
    switch (status) {
      case "confirmed": return "bg-green-100 text-green-800";
      case "checked-in": return "bg-blue-100 text-blue-800";
      case "pending": return "bg-yellow-100 text-yellow-800";
      case "cancelled": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium">Dashboard</h3>
        <p className="text-sm text-muted-foreground">
          {isBusiness
            ? "Welcome to your business dashboard."
            : "Welcome to your property management dashboard."}
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0">
              <p className="text-sm font-medium text-muted-foreground">Total Revenue</p>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-2xl font-semibold">$0</h3>
            </div>
            <p className="text-xs text-muted-foreground mt-1">No revenue recorded yet</p>
          </CardContent>
        </Card>

        {!isBusiness && <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0">
              <p className="text-sm font-medium text-muted-foreground">Occupancy Rate</p>
              <Percent className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-2xl font-semibold">0%</h3>
            </div>
            <p className="text-xs text-muted-foreground mt-1">No bookings recorded yet</p>
          </CardContent>
        </Card>}

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0">
              <p className="text-sm font-medium text-muted-foreground">Total Bookings</p>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-2xl font-semibold">0</h3>
            </div>
            <p className="text-xs text-muted-foreground mt-1">No bookings yet</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0">
              <p className="text-sm font-medium text-muted-foreground">
                {isBusiness ? "New Customers" : "New Guests"}
              </p>
              <Users className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-2xl font-semibold">0</h3>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              No {isBusiness ? "customers" : "guests"} recorded yet
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Revenue Overview</CardTitle>
            <CardDescription>Monthly revenue for the current year</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              {revenueData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No revenue data yet.
                </div>
              ) : <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={revenueData}
                  margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0088FE" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#0088FE" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="name" />
                  <YAxis />
                  <CartesianGrid strokeDasharray="3 3" />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#0088FE"
                    fillOpacity={1}
                    fill="url(#colorRevenue)"
                  />
                </AreaChart>
              </ResponsiveContainer>}
            </div>
          </CardContent>
        </Card>

        {!isBusiness && <Card>
          <CardHeader>
            <CardTitle>Occupancy Rate</CardTitle>
            <CardDescription>Monthly occupancy percentage</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              {occupancyData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No occupancy data yet.
                </div>
              ) : <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={occupancyData}
                  margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                >
                  <XAxis dataKey="name" />
                  <YAxis />
                  <CartesianGrid strokeDasharray="3 3" />
                  <Tooltip />
                  <Bar dataKey="occupancy" fill="#00C49F" />
                </BarChart>
              </ResponsiveContainer>}
            </div>
          </CardContent>
        </Card>}
      </div>

      {/* Booking Sources and Recent Bookings */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle>Booking Sources</CardTitle>
            <CardDescription>Distribution of booking channels</CardDescription>
          </CardHeader>
          <CardContent>
            {bookingSourceData.length === 0 ? (
              <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
                No booking data yet.
              </div>
            ) : (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                  <Pie
                    data={bookingSourceData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  >
                    {bookingSourceData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Recent Bookings</CardTitle>
            <CardDescription>Latest booking activity across all properties</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{isBusiness ? "Customer" : "Guest"}</TableHead>
                  <TableHead>Property</TableHead>
                  <TableHead>Check In</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentBookings.slice(0, 5).map((booking) => (
                  <TableRow key={booking.id}>
                    <TableCell>{booking.guest}</TableCell>
                    <TableCell>{booking.property}</TableCell>
                    <TableCell>{booking.checkIn}</TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${getStatusColor(booking.status)}`}>
                        {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">${booking.amount}</TableCell>
                  </TableRow>
                ))}
                {recentBookings.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                      No bookings yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <div className="flex justify-end mt-4">
              <Button variant="outline" size="sm">View All Bookings</Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Check-ins and Check-outs */}
      {!isBusiness && <Card>
        <CardHeader>
          <CardTitle>Today's Activity</CardTitle>
          <CardDescription>Upcoming check-ins and check-outs</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="check-ins">
            <TabsList className="mb-4">
              <TabsTrigger value="check-ins">Check-ins</TabsTrigger>
              <TabsTrigger value="check-outs">Check-outs</TabsTrigger>
            </TabsList>
            <TabsContent value="check-ins">
              <div className="space-y-4">
                {upcomingCheckIns.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No check-ins scheduled.</p>
                ) : upcomingCheckIns.map((checkin) => (
                  <div key={checkin.id} className="flex items-center justify-between border-b pb-4">
                    <div className="flex items-center space-x-4">
                      <Avatar>
                        <AvatarFallback>{checkin.guest.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{checkin.guest}</p>
                        <p className="text-xs text-muted-foreground">{checkin.property} - {checkin.room}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm">{checkin.date}</p>
                      <Button variant="outline" size="sm" className="mt-1">Check In</Button>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>
            <TabsContent value="check-outs">
              <div className="space-y-4">
                {upcomingCheckOuts.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No check-outs scheduled.</p>
                ) : upcomingCheckOuts.map((checkout) => (
                  <div key={checkout.id} className="flex items-center justify-between border-b pb-4">
                    <div className="flex items-center space-x-4">
                      <Avatar>
                        <AvatarFallback>{checkout.guest.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{checkout.guest}</p>
                        <p className="text-xs text-muted-foreground">{checkout.property} - {checkout.room}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm">{checkout.date}</p>
                      <Button variant="outline" size="sm" className="mt-1">Check Out</Button>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>}

      {/* User properties */}
      <Card>
        <CardHeader>
          <CardTitle>Your {isBusiness ? "Businesses" : "Properties"}</CardTitle>
          <CardDescription>
            {isBusiness ? "Businesses in your portfolio" : "Properties in your portfolio"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {propertiesLoading ? (
            <p className="text-sm text-muted-foreground">Loading properties...</p>
          ) : propertiesError ? (
            <p role="alert" className="text-sm text-destructive">{propertiesError}</p>
          ) : properties.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center">
              <Building className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">You have not added any properties yet.</p>
              <Link href="/dashboard/properties" className="mt-2 inline-block text-sm font-medium text-primary hover:underline">
                Add a {isBusiness ? "business" : "property"}
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {properties.map((property) => (
                <div key={property.id} className="rounded-lg border p-4">
                  <div className="flex items-center gap-2">
                    <div className="rounded-md bg-primary/10 p-2">
                      {property.type === "hotel" ? (
                        <Hotel className="h-5 w-5" />
                      ) : property.type === "villa" ? (
                        <Home className="h-5 w-5" />
                      ) : (
                        <Building className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <h4 className="text-sm font-medium">{property.name}</h4>
                      <p className="text-xs capitalize text-muted-foreground">
                        {isBusiness ? "business" : property.type}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {property.address}, {property.city}, {property.country}
                  </p>
                  {!isBusiness && <p className="mt-1 text-sm">{property.roomCount} rooms</p>}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
