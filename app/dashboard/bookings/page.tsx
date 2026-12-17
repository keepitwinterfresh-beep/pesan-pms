"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, Plus, Search } from "lucide-react";
import { useAppMode } from "@/components/app-mode-provider";
import { BOOKING_SOURCES, BOOKING_SOURCE_LABELS, isBookingSource } from "@/lib/booking-source";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Booking = {
  id: string;
  propertyId: string;
  propertyName: string;
  roomId: string;
  roomName: string;
  guestId: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  totalAmount: number;
  paymentStatus: string;
  bookingStatus: string;
  source: string;
};

type BookingsResponse = {
  bookings?: Booking[];
  error?: string;
};

export default function BookingsPage() {
  const { mode } = useAppMode();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [propertyFilter, setPropertyFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadBookings() {
      if (mode === "business") {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage("");
      try {
        const response = await fetch("/api/bookings");
        const result: BookingsResponse = await response.json();
        if (!response.ok) throw new Error(result.error || "Failed to load bookings");
        if (!Array.isArray(result.bookings)) throw new Error("The booking list could not be read");
        if (!cancelled) setBookings(result.bookings);
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(error instanceof Error ? error.message : "Failed to load bookings");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadBookings();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const properties = useMemo(
    () =>
      Array.from(
        new Map(bookings.map((booking) => [booking.propertyId, booking.propertyName])).entries(),
        ([id, name]) => ({ id, name }),
      ),
    [bookings],
  );

  const filteredBookings = useMemo(() => {
    const search = searchTerm.toLowerCase();
    return bookings.filter((booking) => {
      const sourceName = isBookingSource(booking.source)
        ? BOOKING_SOURCE_LABELS[booking.source]
        : booking.source;
      return (
        (booking.id.toLowerCase().includes(search) ||
          booking.guestName.toLowerCase().includes(search) ||
          booking.roomName.toLowerCase().includes(search) ||
          sourceName.toLowerCase().includes(search)) &&
        (propertyFilter === "all" || booking.propertyId === propertyFilter) &&
        (statusFilter === "all" || booking.bookingStatus === statusFilter) &&
        (sourceFilter === "all" || booking.source === sourceFilter)
      );
    });
  }, [bookings, searchTerm, propertyFilter, statusFilter, sourceFilter]);

  if (mode === "business") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Bookings are available in Hotel mode</CardTitle>
          <CardDescription>Business mode uses sales instead of room bookings.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/dashboard/rooms">Go to Sales</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  function formatDate(dateString: string) {
    return new Date(`${dateString}T12:00:00`).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  function formatSource(source: string) {
    return isBookingSource(source) ? BOOKING_SOURCE_LABELS[source] : source;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-medium">Bookings</h3>
          <p className="text-sm text-muted-foreground">Manage reservations and view their booking sources.</p>
        </div>
        <Button asChild>
          <Link href="/dashboard/bookings/new">
            <Plus className="mr-2 h-4 w-4" />
            New Booking
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>All Bookings</CardTitle>
              <CardDescription>
                {isLoading ? "Loading bookings..." : `${filteredBookings.length} of ${bookings.length} bookings`}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search bookings..."
                  className="pl-8"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="sr-only" htmlFor="booking-property-filter">Property filter</Label>
                <Select value={propertyFilter} onValueChange={setPropertyFilter}>
                  <SelectTrigger id="booking-property-filter" className="w-40">
                    <SelectValue placeholder="All properties" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All properties</SelectItem>
                    {properties.map((property) => (
                      <SelectItem key={property.id} value={property.id}>
                        {property.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36" aria-label="Filter by booking status">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="checked-in">Checked in</SelectItem>
                  <SelectItem value="checked-out">Checked out</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
              <Select value={sourceFilter} onValueChange={setSourceFilter}>
                <SelectTrigger className="w-40" aria-label="Filter by booking source">
                  <SelectValue placeholder="All sources" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All sources</SelectItem>
                  {BOOKING_SOURCES.map((source) => (
                    <SelectItem key={source} value={source}>
                      {BOOKING_SOURCE_LABELS[source]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {errorMessage && (
            <p role="alert" className="mb-4 text-sm text-destructive">
              {errorMessage}
            </p>
          )}
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading bookings...</p>
          ) : filteredBookings.length === 0 ? (
            <div className="py-10 text-center">
              <Calendar className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {bookings.length === 0 ? "No bookings yet. Add a reservation to get started." : "No bookings match your filters."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Booking ID</TableHead>
                  <TableHead>Guest</TableHead>
                  <TableHead>Property / Room</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Check-in</TableHead>
                  <TableHead>Check-out</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBookings.map((booking) => (
                  <TableRow key={booking.id}>
                    <TableCell className="font-medium">{booking.id.slice(0, 8).toUpperCase()}</TableCell>
                    <TableCell>{booking.guestName}</TableCell>
                    <TableCell>
                      <div className="font-medium">{booking.propertyName}</div>
                      <div className="text-sm text-muted-foreground">{booking.roomName}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{formatSource(booking.source)}</Badge>
                    </TableCell>
                    <TableCell>{formatDate(booking.checkIn)}</TableCell>
                    <TableCell>{formatDate(booking.checkOut)}</TableCell>
                    <TableCell>
                      <Badge variant={booking.bookingStatus === "confirmed" ? "default" : "secondary"}>
                        {booking.bookingStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={booking.paymentStatus === "paid" ? "default" : "secondary"}>
                        {booking.paymentStatus}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
