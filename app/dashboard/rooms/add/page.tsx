"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardFooter, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, BedDouble, Upload } from "lucide-react";
import Link from "next/link";
import { useAppMode } from "@/components/app-mode-provider";

type PropertyRecord = {
  id: string;
  name: string;
};

type PropertyResponse = {
  properties?: PropertyRecord[];
  error?: string;
};

// Sample data for room types
const roomTypes = [
  { id: 1, name: "Standard" },
  { id: 2, name: "Deluxe" },
  { id: 3, name: "Superior" },
  { id: 4, name: "Suite" },
  { id: 5, name: "Cottage" },
];

export default function AddRoomPage() {
  const router = useRouter();
  const { mode } = useAppMode();
  const isBusiness = mode === "business";
  const [activeTab, setActiveTab] = useState("basic");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [isLoadingProperties, setIsLoadingProperties] = useState(true);
  const [propertiesError, setPropertiesError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProperties() {
      try {
        const response = await fetch("/api/properties");
        const result: PropertyResponse = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Failed to load properties");
        }
        const propertyList = result.properties;
        if (!Array.isArray(propertyList)) {
          throw new Error("The property list could not be read");
        }

        if (!cancelled) {
          setProperties(propertyList);
          setSelectedPropertyId((current) =>
            propertyList.some((property) => property.id === current)
              ? current
              : propertyList[0]?.id ?? "",
          );
        }
      } catch (loadError) {
        if (!cancelled) {
          setPropertiesError(
            loadError instanceof Error ? loadError.message : "Failed to load properties",
          );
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusiness) return;
    setIsSubmitting(true);

    // Simulate API call
    setTimeout(() => {
      setIsSubmitting(false);
      router.push("/dashboard/rooms");
    }, 1500);
  };

  return (
    <div className="space-y-6">
      {isBusiness && (
        <p role="status" className="rounded-md border bg-muted p-4 text-sm text-muted-foreground">
          Business mode currently changes the interface labels. Sales records are not saved yet.
        </p>
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="icon" asChild>
            <Link href="/dashboard/rooms">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h3 className="text-lg font-medium">{isBusiness ? "Add Sale" : "Add New Room"}</h3>
            <p className="text-sm text-muted-foreground">
              {isBusiness ? "Record a sale for your business" : "Create a new room in your property"}
            </p>
          </div>
        </div>
        <div className="flex space-x-2">
          <Button variant="outline" onClick={() => router.push("/dashboard/rooms")}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting || isBusiness}>
            {isSubmitting ? "Saving..." : isBusiness ? "Sales Entry Unavailable" : "Save Room"}
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="basic">{isBusiness ? "Sale Info" : "Basic Info"}</TabsTrigger>
          <TabsTrigger value="amenities">{isBusiness ? "Sale Details" : "Amenities & Features"}</TabsTrigger>
          <TabsTrigger value="photos">{isBusiness ? "Attachments" : "Photos"}</TabsTrigger>
        </TabsList>

        <TabsContent value="basic" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{isBusiness ? "Sale Information" : "Basic Information"}</CardTitle>
              <CardDescription>
                {isBusiness ? "Enter the basic details about this sale" : "Enter the basic details about your room"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="property">Property *</Label>
                <Select
                  value={selectedPropertyId}
                  onValueChange={setSelectedPropertyId}
                  disabled={isLoadingProperties || properties.length === 0}
                >
                  <SelectTrigger id="property">
                    <SelectValue
                      placeholder={isLoadingProperties ? "Loading properties..." : "Select property"}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {properties.map(property => (
                      <SelectItem key={property.id} value={property.id}>
                        {property.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {propertiesError && (
                  <p role="alert" className="text-sm text-destructive">{propertiesError}</p>
                )}
                {!isLoadingProperties && !propertiesError && properties.length === 0 && (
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
                <Label htmlFor="name">{isBusiness ? "Sale Name" : "Room Name"} *</Label>
                <Input id="name" placeholder={isBusiness ? "Enter sale name" : "e.g., Deluxe Ocean View"} />
                <p className="text-xs text-muted-foreground">
                  {isBusiness
                    ? "Use a short name to identify this sale"
                    : "This is how your room will be displayed to guests"}
                </p>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="type">{isBusiness ? "Sale Category" : "Room Type"} *</Label>
                <Select>
                  <SelectTrigger id="type">
                    <SelectValue placeholder={isBusiness ? "Select category" : "Select room type"} />
                  </SelectTrigger>
                  <SelectContent>
                    {(isBusiness
                      ? [{ id: 1, name: "Product" }, { id: 2, name: "Service" }, { id: 3, name: "Other" }]
                      : roomTypes
                    ).map(type => (
                      <SelectItem key={type.id} value={type.id.toString()}>
                        {type.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea 
                  id="description" 
                  placeholder={isBusiness ? "Describe this sale..." : "Describe your room..."}
                  rows={4}
                />
              </div>
              
              <div className={isBusiness ? "grid grid-cols-1 gap-4" : "grid grid-cols-2 gap-4"}>
                <div className="space-y-2">
                  <Label htmlFor="capacity">{isBusiness ? "Quantity" : "Capacity (Guests)"} *</Label>
                  <Input id="capacity" type="number" min="1" />
                </div>
                {!isBusiness && (
                  <div className="space-y-2">
                    <Label htmlFor="beds">Number of Beds *</Label>
                    <Input id="beds" type="number" min="1" />
                  </div>
                )}
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="price">{isBusiness ? "Sale Amount ($)" : "Price per Night ($)"} *</Label>
                  <Input id="price" type="number" min="0" step="0.01" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <Select defaultValue={isBusiness ? "completed" : "available"}>
                    <SelectTrigger id="status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      {isBusiness ? (
                        <>
                          <SelectItem value="completed">Completed</SelectItem>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="cancelled">Cancelled</SelectItem>
                        </>
                      ) : (
                        <>
                          <SelectItem value="available">Available</SelectItem>
                          <SelectItem value="occupied">Occupied</SelectItem>
                          <SelectItem value="maintenance">Maintenance</SelectItem>
                        </>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button variant="outline" onClick={() => router.push("/dashboard/rooms")}>
                Cancel
              </Button>
              <Button onClick={() => setActiveTab("amenities")}>
                {isBusiness ? "Next: Sale Details" : "Next: Amenities & Features"}
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="amenities" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{isBusiness ? "Sale Details" : "Amenities & Features"}</CardTitle>
              <CardDescription>
                {isBusiness
                  ? "Add any additional information about this sale"
                  : "Add amenities and features available in this room"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isBusiness && <div className="space-y-2">
                <Label>Room Amenities</Label>
                <div className="grid grid-cols-3 gap-2">
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="wifi" className="rounded border-gray-300" />
                    <label htmlFor="wifi">WiFi</label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="tv" className="rounded border-gray-300" />
                    <label htmlFor="tv">TV</label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="ac" className="rounded border-gray-300" />
                    <label htmlFor="ac">Air Conditioning</label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="minibar" className="rounded border-gray-300" />
                    <label htmlFor="minibar">Mini Bar</label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="safe" className="rounded border-gray-300" />
                    <label htmlFor="safe">Safe</label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="balcony" className="rounded border-gray-300" />
                    <label htmlFor="balcony">Balcony</label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="bathtub" className="rounded border-gray-300" />
                    <label htmlFor="bathtub">Bathtub</label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="shower" className="rounded border-gray-300" />
                    <label htmlFor="shower">Shower</label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="hairdryer" className="rounded border-gray-300" />
                    <label htmlFor="hairdryer">Hair Dryer</label>
                  </div>
                </div>
              </div>}
              
              {!isBusiness && <div className="space-y-2">
                <Label htmlFor="roomSize">Room Size (sqm)</Label>
                <Input id="roomSize" type="number" min="0" />
              </div>}
              
              {!isBusiness && <div className="space-y-2">
                <Label htmlFor="view">Room View</Label>
                <Select>
                  <SelectTrigger id="view">
                    <SelectValue placeholder="Select room view" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ocean">Ocean View</SelectItem>
                    <SelectItem value="mountain">Mountain View</SelectItem>
                    <SelectItem value="garden">Garden View</SelectItem>
                    <SelectItem value="city">City View</SelectItem>
                    <SelectItem value="pool">Pool View</SelectItem>
                    <SelectItem value="none">No Specific View</SelectItem>
                  </SelectContent>
                </Select>
              </div>}
              
              <div className="space-y-2">
                <Label htmlFor="additionalFeatures">{isBusiness ? "Additional Sale Details" : "Additional Features"}</Label>
                <Textarea 
                  id="additionalFeatures" 
                  placeholder={isBusiness ? "Enter any additional sale details..." : "Enter any additional features..."}
                  rows={3}
                />
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button variant="outline" onClick={() => setActiveTab("basic")}>
                Previous: Basic Info
              </Button>
              <Button onClick={() => setActiveTab("photos")}>
                Next: Photos
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="photos" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{isBusiness ? "Sale Attachments" : "Room Photos"}</CardTitle>
              <CardDescription>
                {isBusiness ? "Add supporting files for this sale" : "Upload photos of your room"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>{isBusiness ? "Main Attachment" : "Main Photo"}</Label>
                <div className="h-64 rounded-md border border-dashed flex items-center justify-center bg-muted">
                  <div className="text-center">
                    <Upload className="mx-auto h-8 w-8 text-muted-foreground" />
                    <p className="mt-2 text-sm font-medium">
                      {isBusiness ? "Upload Main Attachment" : "Upload Main Photo"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Drag and drop or click to browse
                    </p>
                    <Button variant="outline" size="sm" className="mt-4">
                      Select File
                    </Button>
                  </div>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>{isBusiness ? "Additional Attachments" : "Additional Photos"}</Label>
                <div className="grid grid-cols-3 gap-4">
                  {[1, 2, 3, 4, 5, 6].map((index) => (
                    <div key={index} className="h-32 rounded-md border border-dashed flex items-center justify-center bg-muted">
                      <div className="text-center">
                        <Upload className="mx-auto h-6 w-6 text-muted-foreground" />
                        <p className="mt-1 text-xs text-muted-foreground">
                          {isBusiness ? "Add Attachment" : "Add Photo"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button variant="outline" onClick={() => setActiveTab("amenities")}>
                {isBusiness ? "Previous: Sale Details" : "Previous: Amenities"}
              </Button>
              <Button onClick={handleSubmit} disabled={isSubmitting || isBusiness}>
                {isSubmitting ? "Saving..." : isBusiness ? "Sales Entry Unavailable" : "Save Room"}
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
