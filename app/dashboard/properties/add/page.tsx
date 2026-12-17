"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { useAppMode } from "@/components/app-mode-provider";

type PropertyType = "hotel" | "homestay" | "villa" | "apartment" | "other";

export default function AddPropertyPage() {
  const router = useRouter();
  const { mode } = useAppMode();
  const isBusiness = mode === "business";
  const [name, setName] = useState("");
  const [type, setType] = useState<PropertyType>("hotel");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country, setCountry] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [roomCount, setRoomCount] = useState(1);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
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
          country,
          zipCode: zipCode || null,
          roomCount: isBusiness ? 1 : roomCount,
          phone: phone || null,
          email: email || null,
          website: website || null,
          description: description || null,
        }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) {
        throw new Error(result.error || `Failed to add ${isBusiness ? "business" : "property"}`);
      }

      router.push("/dashboard/properties");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : `Failed to add ${isBusiness ? "business" : "property"}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium">Add New {isBusiness ? "Business" : "Property"}</h3>
        <p className="text-sm text-muted-foreground">
          {isBusiness
            ? "Fill in the details to add a new business to your portfolio."
            : "Fill in the details to add a new property to your portfolio."}
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <Tabs defaultValue="basic">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{isBusiness ? "Business Information" : "Property Information"}</CardTitle>
                <TabsList>
                  <TabsTrigger value="basic">Basic</TabsTrigger>
                  <TabsTrigger value="contact">Contact</TabsTrigger>
                  <TabsTrigger value="additional">Additional</TabsTrigger>
                </TabsList>
              </div>
              <CardDescription>Enter the details of your {isBusiness ? "business" : "property"}</CardDescription>
            </CardHeader>

            <CardContent>
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <TabsContent value="basic" className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">{isBusiness ? "Business Name" : "Property Name"} *</Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder={`Enter ${isBusiness ? "business" : "property"} name`}
                    required
                  />
                </div>
                {!isBusiness && <div className="space-y-2">
                  <Label htmlFor="type">Property Type *</Label>
                  <Select
                    value={type}
                    onValueChange={(value) => {
                      if (value === "hotel" || value === "homestay" || value === "villa" || value === "apartment" || value === "other") {
                        setType(value);
                      }
                    }}
                  >
                    <SelectTrigger id="type">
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
                  <Label htmlFor="address">{isBusiness ? "Business Address" : "Street Address"} *</Label>
                  <Input
                    id="address"
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder={isBusiness ? "Enter business address" : "123 Beach Road"}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="city">City *</Label>
                    <Input
                      id="city"
                      value={city}
                      onChange={(event) => setCity(event.target.value)}
                      placeholder="Bali"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="state">State/Province</Label>
                    <Input
                      id="state"
                      value={state}
                      onChange={(event) => setState(event.target.value)}
                      placeholder="Bali"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="country">Country *</Label>
                    <Input
                      id="country"
                      value={country}
                      onChange={(event) => setCountry(event.target.value)}
                      placeholder="Indonesia"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="zipCode">Postal/Zip Code</Label>
                    <Input
                      id="zipCode"
                      value={zipCode}
                      onChange={(event) => setZipCode(event.target.value)}
                      placeholder="80361"
                    />
                  </div>
                </div>
                {!isBusiness && <div className="space-y-2">
                  <Label htmlFor="rooms">Number of Rooms *</Label>
                  <Input
                    id="rooms"
                    type="number"
                    min="1"
                    max="10000"
                    value={roomCount}
                    onChange={(event) => setRoomCount(Number(event.target.value))}
                    required
                  />
                </div>}
              </TabsContent>

              <TabsContent value="contact" className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="+62 123 456 7890"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="info@sunsetvilla.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="website">Website</Label>
                  <Input
                    id="website"
                    value={website}
                    onChange={(event) => setWebsite(event.target.value)}
                    placeholder="https://sunsetvilla.com"
                  />
                </div>
              </TabsContent>

              <TabsContent value="additional" className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="description">{isBusiness ? "Business Description" : "Property Description"}</Label>
                  <Textarea
                    id="description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder={isBusiness ? "Describe your business..." : "Describe your property..."}
                    rows={5}
                  />
                </div>
              </TabsContent>
            </CardContent>

            <CardFooter className="flex justify-between">
              <Button variant="outline" type="button" onClick={() => router.back()}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : `Save ${isBusiness ? "Business" : "Property"}`}
              </Button>
            </CardFooter>
          </Tabs>
        </Card>
      </form>
    </div>
  );
}
