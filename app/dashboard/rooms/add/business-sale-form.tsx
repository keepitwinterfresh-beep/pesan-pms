"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type Option = { id: string; name: string };

export function BusinessSaleForm() {
  const router = useRouter();
  const [properties, setProperties] = useState<Option[]>([]);
  const [customers, setCustomers] = useState<Option[]>([]);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("product");
  const [propertyId, setPropertyId] = useState("none");
  const [customerId, setCustomerId] = useState("none");
  const [quantity, setQuantity] = useState("1");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState("completed");
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadOptions() {
      try {
        const [propertyResponse, customerResponse] = await Promise.all([
          fetch("/api/properties"),
          fetch("/api/contacts"),
        ]);
        const [propertyResult, customerResult] = await Promise.all([
          propertyResponse.json(),
          customerResponse.json(),
        ]);
        if (!propertyResponse.ok) {
          throw new Error(propertyResult.error || "Failed to load properties");
        }
        if (!customerResponse.ok) {
          throw new Error(customerResult.error || "Failed to load customers");
        }
        if (!Array.isArray(propertyResult.properties) || !Array.isArray(customerResult.contacts)) {
          throw new Error("Sale options could not be loaded");
        }
        if (!cancelled) {
          setProperties(propertyResult.properties);
          setCustomers(customerResult.contacts);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load sale options");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category,
          propertyId: propertyId === "none" ? null : propertyId,
          customerId: customerId === "none" ? null : customerId,
          quantity: Number(quantity),
          amount: Number(amount),
          status,
          description,
        }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to save sale");
      router.push("/dashboard/rooms");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to save sale");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" asChild>
          <Link href="/dashboard/rooms" aria-label="Back to sales">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h3 className="text-lg font-medium">Add Sale</h3>
          <p className="text-sm text-muted-foreground">Record a sale for your business.</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sale Information</CardTitle>
          <CardDescription>Save a sale and optionally associate it with a property and customer.</CardDescription>
        </CardHeader>
        <CardContent>
          {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="sale-name">Sale name *</Label>
                <Input
                  id="sale-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={120}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sale-category">Category *</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger id="sale-category"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="product">Product</SelectItem>
                    <SelectItem value="service">Service</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sale-status">Status *</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger id="sale-status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sale-quantity">Quantity *</Label>
                <Input
                  id="sale-quantity"
                  type="number"
                  min="1"
                  max="1000000"
                  step="1"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sale-amount">Total amount (USD) *</Label>
                <Input
                  id="sale-amount"
                  type="number"
                  min="0"
                  max="1000000000"
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sale-property">Property (optional)</Label>
                <Select value={propertyId} onValueChange={setPropertyId} disabled={isLoading}>
                  <SelectTrigger id="sale-property">
                    <SelectValue placeholder={isLoading ? "Loading properties..." : "Select property"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No property</SelectItem>
                    {properties.map((property) => (
                      <SelectItem key={property.id} value={property.id}>{property.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sale-customer">Customer (optional)</Label>
                <Select value={customerId} onValueChange={setCustomerId} disabled={isLoading}>
                  <SelectTrigger id="sale-customer">
                    <SelectValue placeholder={isLoading ? "Loading customers..." : "Select customer"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No customer</SelectItem>
                    {customers.map((customer) => (
                      <SelectItem key={customer.id} value={customer.id}>{customer.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="sale-description">Description</Label>
                <Textarea
                  id="sale-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={2000}
                  rows={4}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => router.push("/dashboard/rooms")}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || isLoading}>
                {isSubmitting ? "Saving..." : "Save Sale"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
