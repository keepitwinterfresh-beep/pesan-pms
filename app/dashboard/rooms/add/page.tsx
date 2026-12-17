"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useAppMode } from "@/components/app-mode-provider";
import { BusinessSaleForm } from "./business-sale-form";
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
  isRoomStatus,
  ROOM_STATUSES,
  ROOM_STATUS_LABELS,
  type RoomStatus,
} from "@/lib/room-status";

type PropertyRecord = {
  id: string;
  name: string;
};

type PropertiesResponse = {
  properties?: PropertyRecord[];
  error?: string;
};

type CreateRoomResponse = {
  error?: string;
};

const roomTypes = [
  { value: "K", label: "K (King)" },
  { value: "Q", label: "Q (Queen)" },
  { value: "DB", label: "DB (Double Bed)" },
];

export default function AddRoomPage() {
  const router = useRouter();
  const { mode } = useAppMode();
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState(roomTypes[0].value);
  const [capacity, setCapacity] = useState("1");
  const [rate, setRate] = useState("");
  const [status, setStatus] = useState<RoomStatus>("vacant_clean");
  const [description, setDescription] = useState("");
  const [isLoadingProperties, setIsLoadingProperties] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const activePropertyId = selectedPropertyId || properties[0]?.id || "";

  useEffect(() => {
    let cancelled = false;

    async function loadProperties() {
      try {
        const response = await fetch("/api/properties");
        const result: PropertiesResponse = await response.json();
        if (!response.ok) throw new Error(result.error || "Failed to load properties");
        if (!Array.isArray(result.properties)) {
          throw new Error("The property list could not be read");
        }

        if (!cancelled) {
          setProperties(result.properties);
          setSelectedPropertyId(result.properties[0]?.id ?? "");
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(error instanceof Error ? error.message : "Failed to load properties");
        }
      } finally {
        if (!cancelled) setIsLoadingProperties(false);
      }
    }

    void loadProperties();
    return () => {
      cancelled = true;
    };
  }, []);

  if (mode === "business") return <BusinessSaleForm />;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: activePropertyId,
          name,
          type,
          capacity: Number(capacity),
          rate: Number(rate),
          status,
          description: description.trim() || null,
        }),
      });
      const result: CreateRoomResponse = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to create room");
      router.push("/dashboard/rooms");
      router.refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to create room");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/dashboard/rooms" aria-label="Back to rooms">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h3 className="text-lg font-medium">Add New Room</h3>
            <p className="text-sm text-muted-foreground">Add a room and set its current status</p>
          </div>
        </div>
        <Button type="button" variant="outline" onClick={() => router.push("/dashboard/rooms")}>
          Cancel
        </Button>
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Room Information</CardTitle>
            <CardDescription>Choose the property, room details, and housekeeping status.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="property">Property *</Label>
              <Select
                value={activePropertyId}
                onValueChange={setSelectedPropertyId}
                disabled={isLoadingProperties || properties.length === 0}
              >
                <SelectTrigger id="property">
                  <SelectValue placeholder={isLoadingProperties ? "Loading properties..." : "Select property"} />
                </SelectTrigger>
                <SelectContent>
                  {properties.map((property) => (
                    <SelectItem key={property.id} value={property.id}>
                      {property.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!isLoadingProperties && properties.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No properties yet.{" "}
                  <Link href="/dashboard/properties/add" className="text-primary underline">
                    Add a property first
                  </Link>
                  .
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Room name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Room 1 or Ocean View"
                maxLength={120}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="type">Bed type *</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger id="type">
                  <SelectValue placeholder="Select bed type" />
                </SelectTrigger>
                <SelectContent>
                  {roomTypes.map((roomType) => (
                    <SelectItem key={roomType.value} value={roomType.value}>
                      {roomType.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Choose K, Q, or DB for the bed type. Room photos are not required.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="capacity">Capacity (guests) *</Label>
              <Input
                id="capacity"
                type="number"
                min="1"
                max="1000"
                step="1"
                value={capacity}
                onChange={(event) => setCapacity(event.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="rate">Price per night ($) *</Label>
              <Input
                id="rate"
                type="number"
                min="0"
                max="100000000"
                step="1"
                value={rate}
                onChange={(event) => setRate(event.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">Room status *</Label>
              <Select
                value={status}
                onValueChange={(value) => {
                  if (isRoomStatus(value)) setStatus(value);
                }}
              >
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROOM_STATUSES.map((roomStatus) => (
                    <SelectItem key={roomStatus} value={roomStatus}>
                      {ROOM_STATUS_LABELS[roomStatus]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Optional notes about this room"
                maxLength={2000}
                rows={4}
              />
            </div>

            {errorMessage && (
              <p role="alert" className="text-sm text-destructive sm:col-span-2">
                {errorMessage}
              </p>
            )}
          </CardContent>
          <CardFooter className="justify-end">
            <Button type="submit" disabled={isSubmitting || isLoadingProperties || properties.length === 0}>
              {isSubmitting ? "Saving..." : "Save Room"}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}
