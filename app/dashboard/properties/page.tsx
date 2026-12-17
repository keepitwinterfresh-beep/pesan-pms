"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building, Hotel, Home, Trash2 } from "lucide-react";
import { useAppMode } from "@/components/app-mode-provider";

type PropertyRecord = {
  id: string;
  name: string;
  type: "hotel" | "homestay" | "villa" | "apartment" | "other";
  address: string;
  city: string;
  state: string | null;
  country: string;
  roomCount: number;
};

type PropertyResponse = {
  properties?: PropertyRecord[];
  property?: PropertyRecord;
  error?: string;
};

function isPropertyType(value: string): value is PropertyRecord["type"] {
  return value === "hotel" || value === "homestay" || value === "villa" || value === "apartment" || value === "other";
}

export default function PropertiesPage() {
  const { mode } = useAppMode();
  const isBusiness = mode === "business";
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [name, setName] = useState("");
  const [type, setType] = useState<PropertyRecord["type"]>("hotel");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [roomCount, setRoomCount] = useState("1");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProperties() {
      try {
        const response = await fetch("/api/properties");
        const result: PropertyResponse = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Failed to load properties");
        }
        if (!cancelled) setProperties(result.properties || []);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load properties");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadProperties();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAddProperty = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          type: isBusiness ? "other" : type,
          address,
          city,
          state: state || null,
          roomCount: Number(roomCount),
        }),
      });
      const result: PropertyResponse = await response.json();
      if (!response.ok || !result.property) {
        throw new Error(result.error || `Failed to add ${isBusiness ? "business" : "property"}`);
      }

      setProperties((current) => [result.property!, ...current]);
      setName("");
      setType("hotel");
      setAddress("");
      setCity("");
      setState("");
      setRoomCount("1");
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : `Failed to add ${isBusiness ? "business" : "property"}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteProperty = async (id: string) => {
    const property = properties.find((item) => item.id === id);
    if (!property) return;

    const confirmed = window.confirm(
      `Permanently delete "${property.name}"? Any linked rooms, bookings, and payment records will also be deleted. Guest profiles and sales will remain; linked sales will be unassigned.`
    );
    if (!confirmed) return;

    setError("");
    setDeletingId(id);

    try {
      const response = await fetch(`/api/properties/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const result: PropertyResponse = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to delete property");
      }
      setProperties((current) => current.filter((property) => property.id !== id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : `Failed to delete ${isBusiness ? "business" : "property"}`);
    } finally {
      setDeletingId(null);
    }
  };

  const getPropertyIcon = (propertyType: string) => {
    switch (propertyType) {
      case "hotel":
        return <Hotel className="h-5 w-5" />;
      case "villa":
        return <Home className="h-5 w-5" />;
      default:
        return <Building className="h-5 w-5" />;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium">{isBusiness ? "Businesses" : "Properties"}</h3>
        <p className="text-sm text-muted-foreground">
          {isBusiness ? "Manage your businesses." : "Manage your properties and accommodations."}
        </p>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{isBusiness ? "Add New Business" : "Add New Property"}</CardTitle>
            <CardDescription>
              {isBusiness ? "Add a business to your portfolio. " : "Add a property to your portfolio. "}
              <Link href="/dashboard/properties/add" className="font-medium text-primary hover:underline">
                Enter full details
              </Link>
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleAddProperty}>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="property-name">{isBusiness ? "Business Name" : "Property Name"}</Label>
                <Input
                  id="property-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={isBusiness ? "Enter business name" : "Enter property name"}
                  required
                />
              </div>
              {!isBusiness && <div className="space-y-2">
                <Label htmlFor="property-type">Property Type</Label>
                <Select
                  value={type}
                  onValueChange={(value) => {
                    if (isPropertyType(value)) setType(value);
                  }}
                >
                  <SelectTrigger id="property-type">
                    <SelectValue placeholder="Select property type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hotel">Hotel</SelectItem>
                    <SelectItem value="homestay">Homestay</SelectItem>
                    <SelectItem value="villa">Villa</SelectItem>
                    <SelectItem value="apartment">Apartment</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>}
              <div className="space-y-2">
                <Label htmlFor="property-address">{isBusiness ? "Business Address" : "Address"}</Label>
                <Input
                  id="property-address"
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  placeholder="Enter street address"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="property-city">City</Label>
                  <Input
                    id="property-city"
                    value={city}
                    onChange={(event) => setCity(event.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="property-state">State/Province</Label>
                  <Input
                    id="property-state"
                    value={state}
                    onChange={(event) => setState(event.target.value)}
                  />
                </div>
              </div>
              {!isBusiness && <div className="space-y-2">
                <Label htmlFor="property-rooms">Number of Rooms</Label>
                <Input
                  id="property-rooms"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={5}
                  value={roomCount}
                  onChange={(event) =>
                    setRoomCount(event.target.value.replace(/\D/g, "").slice(0, 5))
                  }
                  required
                />
              </div>}
            </CardContent>
            <CardFooter>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : `Add ${isBusiness ? "Business" : "Property"}`}
              </Button>
            </CardFooter>
          </form>
        </Card>

        <div className="space-y-4">
          <h4 className="text-sm font-medium">Your {isBusiness ? "Businesses" : "Properties"}</h4>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">
              Loading {isBusiness ? "businesses" : "properties"}...
            </p>
          ) : properties.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center">
              <Building className="mx-auto h-8 w-8 text-muted-foreground" />
              <h3 className="mt-2 text-sm font-medium">No {isBusiness ? "businesses" : "properties"}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Add your first {isBusiness ? "business" : "property"} to get started.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {properties.map((property) => (
                <Card key={property.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center">
                        <div className="mr-2 rounded-md bg-primary/10 p-2">
                          {getPropertyIcon(property.type)}
                        </div>
                        <div>
                          <CardTitle className="text-base">{property.name}</CardTitle>
                          <CardDescription className="text-xs">{isBusiness ? "Business" : property.type}</CardDescription>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${property.name}`}
                        disabled={deletingId === property.id}
                        onClick={() => void handleDeleteProperty(property.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-sm">
                      <p className="text-muted-foreground">
                        {[property.address, property.city, property.state, property.country]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                      {!isBusiness && <p className="mt-1">{property.roomCount} rooms</p>}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
