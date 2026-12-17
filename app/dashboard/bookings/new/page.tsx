"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Calendar } from "lucide-react";
import { useAppMode } from "@/components/app-mode-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { Textarea } from "@/components/ui/textarea";
import {
  BOOKING_SOURCES,
  BOOKING_SOURCE_LABELS,
  isBookingSource,
  type BookingSource,
} from "@/lib/booking-source";

type PropertyRecord = {
  id: string;
  name: string;
};

type RoomRecord = {
  id: string;
  propertyId: string;
  name: string;
  rate: number;
  status: string;
};

type GuestRecord = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
};

type PropertiesResponse = {
  properties?: PropertyRecord[];
  error?: string;
};

type RoomsResponse = {
  rooms?: RoomRecord[];
  error?: string;
};

type GuestsResponse = {
  contacts?: GuestRecord[];
  error?: string;
};

type CreateBookingResponse = {
  error?: string;
};

const sourceNames: Record<BookingSource, string> = BOOKING_SOURCE_LABELS;

export default function NewBookingPage() {
  const router = useRouter();
  const { mode } = useAppMode();
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [selectedGuest, setSelectedGuest] = useState("new");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [source, setSource] = useState<BookingSource>("direct");
  const [bookingStatus, setBookingStatus] = useState<"confirmed" | "pending">("confirmed");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [adults, setAdults] = useState("1");
  const [children, setChildren] = useState("0");
  const [notes, setNotes] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadBookingOptions() {
      if (mode === "business") {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage("");
      try {
        const [propertyResponse, roomResponse, guestResponse] = await Promise.all([
          fetch("/api/properties"),
          fetch("/api/rooms"),
          fetch("/api/contacts"),
        ]);
        const [propertyResult, roomResult, guestResult] = await Promise.all([
          propertyResponse.json() as Promise<PropertiesResponse>,
          roomResponse.json() as Promise<RoomsResponse>,
          guestResponse.json() as Promise<GuestsResponse>,
        ]);
        if (!propertyResponse.ok) throw new Error(propertyResult.error || "Failed to load properties");
        if (!roomResponse.ok) throw new Error(roomResult.error || "Failed to load rooms");
        if (!guestResponse.ok) throw new Error(guestResult.error || "Failed to load guests");

        const propertyList = propertyResult.properties;
        const roomList = roomResult.rooms;
        const guestList = guestResult.contacts;
        if (!Array.isArray(propertyList) || !Array.isArray(roomList) || !Array.isArray(guestList)) {
          throw new Error("Booking options could not be read");
        }

        if (!cancelled) {
          setProperties(propertyList);
          setRooms(roomList);
          setGuests(guestList);
          setSelectedPropertyId((current) =>
            propertyList.some((property) => property.id === current)
              ? current
              : propertyList[0]?.id ?? "",
          );
          setSelectedGuest((current) =>
            current === "new" || guestList.some((guest) => guest.id === current)
              ? current
              : "new",
          );
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(error instanceof Error ? error.message : "Failed to load booking options");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadBookingOptions();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const activePropertyId = selectedPropertyId || properties[0]?.id || "";
  const availableRooms = useMemo(
    () =>
      rooms.filter(
        (room) => room.propertyId === activePropertyId && room.status !== "maintenance",
      ),
    [rooms, activePropertyId],
  );
  const activeRoomId =
    selectedRoomId && availableRooms.some((room) => room.id === selectedRoomId)
      ? selectedRoomId
      : availableRooms[0]?.id ?? "";
  const selectedRoom = availableRooms.find((room) => room.id === activeRoomId);
  const nights =
    checkIn && checkOut
      ? (() => {
          const duration =
            Date.parse(`${checkOut}T00:00:00.000Z`) -
            Date.parse(`${checkIn}T00:00:00.000Z`);
          return Number.isFinite(duration) ? Math.max(0, Math.round(duration / 86400000)) : 0;
        })()
      : 0;
  const totalAmount = selectedRoom && nights > 0 ? selectedRoom.rate * nights : 0;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: activePropertyId,
          roomId: activeRoomId,
          ...(selectedGuest === "new"
            ? {
                newGuest: {
                  name: guestName,
                  email: guestEmail,
                  phone: guestPhone,
                },
              }
            : { guestId: selectedGuest }),
          source,
          bookingStatus,
          checkIn,
          checkOut,
          adults: Number(adults),
          children: Number(children),
          totalAmount,
          notes: notes.trim() || null,
        }),
      });
      const result: CreateBookingResponse = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to create booking");
      router.push("/dashboard/bookings");
      router.refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to create booking");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (mode === "business") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Bookings are available in Hotel mode</CardTitle>
          <CardDescription>Business mode uses sales instead of room bookings.</CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild>
            <Link href="/dashboard/rooms">Go to Sales</Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/dashboard/bookings" aria-label="Back to bookings">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h3 className="text-lg font-medium">New Booking</h3>
            <p className="text-sm text-muted-foreground">Record a hotel reservation and its booking source.</p>
          </div>
        </div>
        <Button type="button" variant="outline" onClick={() => router.push("/dashboard/bookings")}>
          Cancel
        </Button>
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Reservation Details</CardTitle>
            <CardDescription>
              Enter a reservation manually. Selecting Booking.com or Expedia records its source; it does not sign in or sync accounts.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="property">Property *</Label>
              <Select
                value={activePropertyId}
                onValueChange={(value) => {
                  setSelectedPropertyId(value);
                  setSelectedRoomId("");
                }}
                disabled={isLoading || properties.length === 0}
              >
                <SelectTrigger id="property">
                  <SelectValue placeholder={isLoading ? "Loading properties..." : "Select property"} />
                </SelectTrigger>
                <SelectContent>
                  {properties.map((property) => (
                    <SelectItem key={property.id} value={property.id}>
                      {property.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!isLoading && properties.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Add a property before creating a booking.{" "}
                  <Link href="/dashboard/properties/add" className="text-primary underline">
                    Add property
                  </Link>
                  .
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="room">Room *</Label>
              <Select
                value={activeRoomId}
                onValueChange={setSelectedRoomId}
                disabled={isLoading || availableRooms.length === 0}
              >
                <SelectTrigger id="room">
                  <SelectValue placeholder={availableRooms.length ? "Select room" : "No rooms available"} />
                </SelectTrigger>
                <SelectContent>
                  {availableRooms.map((room) => (
                    <SelectItem key={room.id} value={room.id}>
                      {room.name} · ${room.rate}/night
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!isLoading && availableRooms.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Add a room that is not in maintenance before creating a booking.{" "}
                  <Link href="/dashboard/rooms/add" className="text-primary underline">
                    Add room
                  </Link>
                  .
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="source">Booking source *</Label>
              <Select
                value={source}
                onValueChange={(value) => {
                  if (isBookingSource(value)) setSource(value);
                }}
              >
                <SelectTrigger id="source">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BOOKING_SOURCES.map((bookingSource) => (
                    <SelectItem key={bookingSource} value={bookingSource}>
                      {sourceNames[bookingSource]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bookingStatus">Reservation status *</Label>
              <Select
                value={bookingStatus}
                onValueChange={(value) => {
                  if (value === "confirmed" || value === "pending") setBookingStatus(value);
                }}
              >
                <SelectTrigger id="bookingStatus">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="checkIn">Check-in *</Label>
              <div className="relative">
                <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="checkIn"
                  type="date"
                  className="pl-10"
                  value={checkIn}
                  onChange={(event) => setCheckIn(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="checkOut">Check-out *</Label>
              <div className="relative">
                <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="checkOut"
                  type="date"
                  className="pl-10"
                  value={checkOut}
                  onChange={(event) => setCheckOut(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="adults">Adults *</Label>
              <Input
                id="adults"
                type="number"
                min="1"
                max="20"
                step="1"
                value={adults}
                onChange={(event) => setAdults(event.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="children">Children</Label>
              <Input
                id="children"
                type="number"
                min="0"
                max="20"
                step="1"
                value={children}
                onChange={(event) => setChildren(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="guest">Guest *</Label>
              <Select value={selectedGuest} onValueChange={setSelectedGuest}>
                <SelectTrigger id="guest">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="new">Add a new guest</SelectItem>
                  {guests.map((guest) => (
                    <SelectItem key={guest.id} value={guest.id}>
                      {guest.name}{guest.email ? ` (${guest.email})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedGuest === "new" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="guestName">Guest name *</Label>
                  <Input
                    id="guestName"
                    value={guestName}
                    onChange={(event) => setGuestName(event.target.value)}
                    maxLength={120}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="guestEmail">Guest email *</Label>
                  <Input
                    id="guestEmail"
                    type="email"
                    value={guestEmail}
                    onChange={(event) => setGuestEmail(event.target.value)}
                    maxLength={254}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="guestPhone">Guest phone *</Label>
                  <Input
                    id="guestPhone"
                    value={guestPhone}
                    onChange={(event) => setGuestPhone(event.target.value)}
                    maxLength={64}
                    required
                  />
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label htmlFor="totalAmount">Total amount ($)</Label>
              <Input id="totalAmount" value={totalAmount} readOnly />
              <p className="text-xs text-muted-foreground">
                {nights > 0
                  ? `${nights} night${nights === 1 ? "" : "s"} at the selected room rate`
                  : "Choose valid check-in and check-out dates to calculate the total."}
              </p>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                maxLength={2000}
                rows={3}
              />
            </div>

            {errorMessage && (
              <p role="alert" className="text-sm text-destructive sm:col-span-2">
                {errorMessage}
              </p>
            )}
          </CardContent>
          <CardFooter className="justify-end">
            <Button
              type="submit"
              disabled={
                isSubmitting ||
                isLoading ||
                !activePropertyId ||
                !activeRoomId ||
                nights <= 0 ||
                totalAmount < 0
              }
            >
              {isSubmitting ? "Saving..." : "Save Booking"}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}
