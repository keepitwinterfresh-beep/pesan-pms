"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { useAppMode } from "@/components/app-mode-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type PropertyRecord = { id: string; name: string };
type RoomRecord = { id: string; propertyId: string; name: string; rate: number; status: string };
type FolioGuest = {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  zipCode: string;
  idType: string;
  idNumber: string;
  notes: string;
};

function localDate(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const today = localDate(new Date());
const tomorrowDate = new Date();
tomorrowDate.setDate(tomorrowDate.getDate() + 1);
const tomorrow = localDate(tomorrowDate);
const emptyGuest: FolioGuest = {
  name: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  country: "",
  zipCode: "",
  idType: "",
  idNumber: "",
  notes: "",
};

export default function NewFolioPage() {
  const router = useRouter();
  const { mode } = useAppMode();
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [propertyId, setPropertyId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [nightlyRate, setNightlyRate] = useState("");
  const [checkIn, setCheckIn] = useState(today);
  const [checkOut, setCheckOut] = useState(tomorrow);
  const [guest, setGuest] = useState<FolioGuest>(emptyGuest);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadOptions() {
      if (mode !== "hotel") {
        setIsLoading(false);
        return;
      }

      try {
        const [propertyResponse, roomResponse] = await Promise.all([
          fetch("/api/properties"),
          fetch("/api/rooms"),
        ]);
        const [propertyResult, roomResult] = await Promise.all([
          propertyResponse.json(),
          roomResponse.json(),
        ]);
        if (!propertyResponse.ok) throw new Error(propertyResult.error || "Failed to load properties");
        if (!roomResponse.ok) throw new Error(roomResult.error || "Failed to load rooms");
        if (!Array.isArray(propertyResult.properties) || !Array.isArray(roomResult.rooms)) {
          throw new Error("Folio options could not be read");
        }

        if (!cancelled) {
          setProperties(propertyResult.properties);
          setRooms(roomResult.rooms);
          setPropertyId(propertyResult.properties[0]?.id ?? "");
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(error instanceof Error ? error.message : "Failed to load folio options");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const availableRooms = useMemo(
    () => rooms.filter((room) => room.propertyId === propertyId && room.status !== "maintenance"),
    [rooms, propertyId],
  );
  const selectedRoom = availableRooms.find((room) => room.id === roomId) ?? availableRooms[0];
  useEffect(() => {
    setNightlyRate(selectedRoom ? String(selectedRoom.rate) : "");
  }, [selectedRoom?.id, selectedRoom?.rate]);

  const nights = Math.max(
    0,
    Math.round(
      (Date.parse(`${checkOut}T00:00:00.000Z`) - Date.parse(`${checkIn}T00:00:00.000Z`)) /
        86400000,
    ),
  );
  const parsedNightlyRate = Number(nightlyRate);
  const isValidNightlyRate =
    nightlyRate.trim() !== "" &&
    Number.isSafeInteger(parsedNightlyRate) &&
    parsedNightlyRate >= 0 &&
    parsedNightlyRate <= 100000000;
  const totalAmount = selectedRoom && nights > 0 && isValidNightlyRate
    ? parsedNightlyRate * nights
    : 0;

  function updateGuest(field: keyof FolioGuest, value: string) {
    setGuest((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    if (!selectedRoom) {
      setErrorMessage("Add a room to this property before creating a folio.");
      return;
    }
    if (!propertyId || !checkIn || !checkOut || nights < 1) {
      setErrorMessage("Choose a property, room, and valid stay dates.");
      return;
    }
    if (!isValidNightlyRate || totalAmount > 1000000000) {
      setErrorMessage("Enter a valid nightly price; the total stay price must not exceed $1,000,000,000.");
      return;
    }

    setIsSubmitting(true);
    try {
      const currentDate = localDate(new Date());
      const bookingStatus =
        checkIn <= currentDate && checkOut > currentDate ? "checked-in" : "confirmed";
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          roomId: selectedRoom.id,
          newGuest: {
            ...guest,
            email: guest.email.trim() || null,
            phone: guest.phone.trim() || null,
            address: guest.address.trim() || null,
            city: guest.city.trim() || null,
            state: guest.state.trim() || null,
            country: guest.country.trim() || null,
            zipCode: guest.zipCode.trim() || null,
            idType: guest.idType.trim() || null,
            idNumber: guest.idNumber.trim() || null,
            notes: guest.notes.trim() || null,
          },
          source: "direct",
          bookingStatus,
          checkIn,
          checkOut,
          adults: 1,
          children: 0,
          totalAmount,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to create folio");
      if (!result.booking?.id) throw new Error("The new folio could not be read");
      router.push(`/dashboard/folios/edit?bookingId=${encodeURIComponent(result.booking.id)}`);
      router.refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to create folio");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (mode !== "hotel") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Folios are available in Hotel mode</CardTitle>
          <CardDescription>Business mode uses customers and sales instead of guest room folios.</CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild><Link href="/dashboard/rooms">Go to Sales</Link></Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" asChild>
          <Link href="/dashboard/folios/edit" aria-label="Back to folios"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <h1 className="text-lg font-medium">New Folio</h1>
          <p className="text-sm text-muted-foreground">Add a guest and assign a room for their stay.</p>
        </div>
      </div>

      {errorMessage && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Loading properties and rooms...</p>
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5" />Stay details</CardTitle>
              <CardDescription>Choose where the guest will stay and their dates.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="folio-property">Property *</Label>
                <Select value={propertyId || "none"} onValueChange={(value) => {
                  setPropertyId(value === "none" ? "" : value);
                  setRoomId("");
                }}>
                  <SelectTrigger id="folio-property"><SelectValue placeholder="Select a property" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select a property</SelectItem>
                    {properties.map((property) => (
                      <SelectItem key={property.id} value={property.id}>{property.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="folio-room">Room *</Label>
                <Select value={selectedRoom?.id || "none"} onValueChange={(value) => setRoomId(value === "none" ? "" : value)}>
                  <SelectTrigger id="folio-room"><SelectValue placeholder="Select a room" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select a room</SelectItem>
                    {availableRooms.map((room) => (
                      <SelectItem key={room.id} value={room.id}>{room.name} · ${room.rate}/night</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!availableRooms.length && (
                  <p className="text-xs text-muted-foreground">No available rooms for this property.</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="folio-nightly-rate">Price per night ($) *</Label>
                <Input
                  id="folio-nightly-rate"
                  type="number"
                  min={0}
                  max={100000000}
                  step={1}
                  value={nightlyRate}
                  onChange={(event) => setNightlyRate(event.target.value)}
                  required
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="folio-check-in">Check-in *</Label>
                  <Input id="folio-check-in" type="date" value={checkIn} onChange={(event) => setCheckIn(event.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="folio-check-out">Check-out *</Label>
                  <Input id="folio-check-out" type="date" min={checkIn || undefined} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} required />
                </div>
              </div>
              <div className="rounded-lg border p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Stay length</span>
                  <span>{nights} {nights === 1 ? "night" : "nights"}</span>
                </div>
                <div className="mt-2 flex justify-between border-t pt-2 font-medium">
                  <span>Estimated room total</span>
                  <span>${totalAmount.toLocaleString()}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Guest information</CardTitle>
              <CardDescription>Enter the guest details manually. Email and phone are optional.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="guest-name">Full name *</Label>
                <Input id="guest-name" value={guest.name} onChange={(event) => updateGuest("name", event.target.value)} maxLength={120} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guest-email">Email (optional)</Label>
                <Input id="guest-email" type="email" value={guest.email} onChange={(event) => updateGuest("email", event.target.value)} maxLength={254} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guest-phone">Phone (optional)</Label>
                <Input id="guest-phone" value={guest.phone} onChange={(event) => updateGuest("phone", event.target.value)} maxLength={64} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="guest-address">Address</Label>
                <Input id="guest-address" value={guest.address} onChange={(event) => updateGuest("address", event.target.value)} maxLength={255} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guest-city">City</Label>
                <Input id="guest-city" value={guest.city} onChange={(event) => updateGuest("city", event.target.value)} maxLength={120} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guest-state">State / Province</Label>
                <Input id="guest-state" value={guest.state} onChange={(event) => updateGuest("state", event.target.value)} maxLength={120} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guest-country">Country</Label>
                <Input id="guest-country" value={guest.country} onChange={(event) => updateGuest("country", event.target.value)} maxLength={120} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guest-zip">Postal / Zip code</Label>
                <Input id="guest-zip" value={guest.zipCode} onChange={(event) => updateGuest("zipCode", event.target.value)} maxLength={32} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guest-id-type">ID type</Label>
                <Input id="guest-id-type" value={guest.idType} onChange={(event) => updateGuest("idType", event.target.value)} maxLength={80} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guest-id-number">ID number</Label>
                <Input id="guest-id-number" value={guest.idNumber} onChange={(event) => updateGuest("idNumber", event.target.value)} maxLength={120} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="guest-notes">Guest notes</Label>
                <Textarea id="guest-notes" value={guest.notes} onChange={(event) => updateGuest("notes", event.target.value)} maxLength={2000} rows={3} />
              </div>
            </CardContent>
            <CardFooter className="justify-end">
              <Button type="submit" disabled={isSubmitting || !properties.length || !selectedRoom}>
                {isSubmitting ? "Creating folio..." : "Create Folio"}
              </Button>
            </CardFooter>
          </Card>
        </form>
      )}
    </div>
  );
}
