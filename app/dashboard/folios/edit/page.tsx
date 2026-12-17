"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { useAppMode } from "@/components/app-mode-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Folio = {
  id: string;
  propertyId: string;
  propertyName: string;
  roomId: string;
  roomName: string;
  guestId: string;
  guestName: string;
  guestEmail: string | null;
  guestPhone: string | null;
  guestAddress: string | null;
  guestCity: string | null;
  guestState: string | null;
  guestCountry: string | null;
  guestZipCode: string | null;
  guestIdType: string | null;
  guestIdNumber: string | null;
  guestNotes: string | null;
  checkIn: string;
  checkOut: string;
  totalAmount: number;
  paymentStatus: string;
  bookingStatus: string;
};
type Room = { id: string; propertyId: string; name: string; status: string };
type Payment = {
  id: string;
  amount: number;
  method: string;
  status: string;
  notes: string | null;
  createdAt: string;
};
type GuestForm = {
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

const emptyGuest: GuestForm = {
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

function formatDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function EditFolioPage() {
  const { mode } = useAppMode();
  const [folios, setFolios] = useState<Folio[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guest, setGuest] = useState<GuestForm>(emptyGuest);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoadingPayments, setIsLoadingPayments] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const selectedFolio = folios.find((folio) => folio.id === selectedId);
  const canCheckOut =
    selectedFolio !== undefined &&
    selectedFolio.bookingStatus !== "checked-out" &&
    selectedFolio.checkIn <= new Date().toISOString().slice(0, 10);
  const availableRooms = useMemo(
    () => rooms.filter((room) =>
      room.propertyId === selectedFolio?.propertyId &&
      (room.status !== "maintenance" || room.id === selectedFolio?.roomId),
    ),
    [rooms, selectedFolio],
  );

  async function loadFolios(preferredId?: string) {
    const [folioResponse, roomResponse] = await Promise.all([
      fetch("/api/bookings"),
      fetch("/api/rooms"),
    ]);
    const [folioResult, roomResult] = await Promise.all([
      folioResponse.json(),
      roomResponse.json(),
    ]);
    if (!folioResponse.ok) throw new Error(folioResult.error || "Failed to load folios");
    if (!roomResponse.ok) throw new Error(roomResult.error || "Failed to load rooms");
    if (!Array.isArray(folioResult.bookings) || !Array.isArray(roomResult.rooms)) {
      throw new Error("Folio data could not be read");
    }

    const list = folioResult.bookings as Folio[];
    setFolios(list);
    setRooms(roomResult.rooms);
    const queryId = typeof window === "undefined"
      ? ""
      : new URLSearchParams(window.location.search).get("bookingId") || "";
    const nextId = preferredId || queryId || selectedId;
    setSelectedId(list.some((folio) => folio.id === nextId) ? nextId : list[0]?.id ?? "");
  }

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      if (mode !== "hotel") {
        setIsLoading(false);
        return;
      }
      try {
        await loadFolios();
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(error instanceof Error ? error.message : "Failed to load folios");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void initialize();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  useEffect(() => {
    if (!selectedFolio) return;
    setRoomId(selectedFolio.roomId);
    setCheckOut(selectedFolio.checkOut);
    setGuest({
      name: selectedFolio.guestName,
      email: selectedFolio.guestEmail ?? "",
      phone: selectedFolio.guestPhone ?? "",
      address: selectedFolio.guestAddress ?? "",
      city: selectedFolio.guestCity ?? "",
      state: selectedFolio.guestState ?? "",
      country: selectedFolio.guestCountry ?? "",
      zipCode: selectedFolio.guestZipCode ?? "",
      idType: selectedFolio.guestIdType ?? "",
      idNumber: selectedFolio.guestIdNumber ?? "",
      notes: selectedFolio.guestNotes ?? "",
    });
  }, [selectedFolio]);

  useEffect(() => {
    let cancelled = false;
    async function loadPayments() {
      if (!selectedId || mode !== "hotel") {
        setPayments([]);
        setIsLoadingPayments(false);
        return;
      }
      setIsLoadingPayments(true);
      try {
        const response = await fetch(`/api/payments?bookingId=${encodeURIComponent(selectedId)}`);
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Failed to load payment records");
        if (!Array.isArray(result.payments)) throw new Error("Payment records could not be read");
        if (!cancelled) setPayments(result.payments);
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(error instanceof Error ? error.message : "Failed to load payment records");
        }
      } finally {
        if (!cancelled) setIsLoadingPayments(false);
      }
    }
    void loadPayments();
    return () => {
      cancelled = true;
    };
  }, [selectedId, mode]);

  function updateGuest(field: keyof GuestForm, value: string) {
    setGuest((current) => ({ ...current, [field]: value }));
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFolio) return;
    setErrorMessage("");
    setSuccessMessage("");
    setIsSaving(true);
    try {
      const response = await fetch(`/api/bookings/${encodeURIComponent(selectedFolio.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          checkOut,
          guest: {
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
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to update folio");
      await loadFolios(selectedFolio.id);
      setSuccessMessage("Folio updated.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to update folio");
    } finally {
      setIsSaving(false);
    }
  }

  async function handlePayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFolio) return;
    setErrorMessage("");
    setSuccessMessage("");
    setIsPaying(true);
    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: selectedFolio.id,
          amount: Number(paymentAmount),
          method: paymentMethod,
          notes: paymentNotes.trim() || null,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to add payment");
      setPaymentAmount("");
      setPaymentNotes("");
      await Promise.all([loadFolios(selectedFolio.id), reloadPayments(selectedFolio.id)]);
      setSuccessMessage("Payment recorded.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to add payment");
    } finally {
      setIsPaying(false);
    }
  }

  async function reloadPayments(bookingId: string) {
    const response = await fetch(`/api/payments?bookingId=${encodeURIComponent(bookingId)}`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Failed to load payment records");
    if (!Array.isArray(result.payments)) throw new Error("Payment records could not be read");
    setPayments(result.payments);
  }

  async function handleCheckout() {
    if (!selectedFolio || selectedFolio.bookingStatus === "checked-out") return;
    if (!window.confirm(`Check out ${selectedFolio.guestName} from ${selectedFolio.roomName}?`)) return;
    setErrorMessage("");
    setSuccessMessage("");
    setIsSaving(true);
    try {
      const response = await fetch(`/api/bookings/${encodeURIComponent(selectedFolio.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingStatus: "checked-out" }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to check out guest");
      await loadFolios(selectedFolio.id);
      setSuccessMessage("Guest checked out. The room is marked vacant and dirty.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to check out guest");
    } finally {
      setIsSaving(false);
    }
  }

  function printFolio() {
    document.body.classList.add("folio-print-mode");
    window.addEventListener(
      "afterprint",
      () => document.body.classList.remove("folio-print-mode"),
      { once: true },
    );
    window.print();
  }

  if (mode !== "hotel") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Folios are available in Hotel mode</CardTitle>
          <CardDescription>Business mode uses customers and sales instead of guest room folios.</CardDescription>
        </CardHeader>
        <CardFooter><Button asChild><Link href="/dashboard/rooms">Go to Sales</Link></Button></CardFooter>
      </Card>
    );
  }

  return (
    <>
    <div className="space-y-6 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-medium">Edit Folio</h1>
          <p className="text-sm text-muted-foreground">Update a guest stay, record payments, or check out.</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={printFolio}
            disabled={!selectedFolio || isLoadingPayments}
          >
            <Printer className="mr-2 h-4 w-4" />
            {isLoadingPayments ? "Loading payments..." : "Print Guest & Payments"}
          </Button>
          <Button variant="outline" asChild><Link href="/dashboard/folios/new">New Folio</Link></Button>
          <Button
            variant="destructive"
            onClick={() => void handleCheckout()}
            disabled={!canCheckOut || isSaving}
          >
            Check out
          </Button>
        </div>
      </div>

      {errorMessage && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
      {successMessage && <p role="status" className="text-sm text-emerald-500">{successMessage}</p>}
      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Loading folios...</p>
      ) : folios.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No folios yet</CardTitle>
            <CardDescription>Create a folio to add a guest and assign their room.</CardDescription>
          </CardHeader>
          <CardFooter><Button asChild><Link href="/dashboard/folios/new">Create Folio</Link></Button></CardFooter>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Select a folio</CardTitle>
              <CardDescription>Choose the guest stay you want to manage.</CardDescription>
            </CardHeader>
            <CardContent>
              <Select value={selectedId} onValueChange={(value) => {
                setSelectedId(value);
                setErrorMessage("");
                setSuccessMessage("");
              }}>
                <SelectTrigger aria-label="Select folio"><SelectValue placeholder="Select a folio" /></SelectTrigger>
                <SelectContent>
                  {folios.map((folio) => (
                    <SelectItem key={folio.id} value={folio.id}>
                      {folio.guestName} · {folio.propertyName} / {folio.roomName} · checks out {formatDate(folio.checkOut)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {selectedFolio && (
            <div className="grid gap-6 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle>{selectedFolio.guestName}</CardTitle>
                      <CardDescription>{selectedFolio.propertyName} · Folio {selectedFolio.id.slice(0, 8).toUpperCase()}</CardDescription>
                    </div>
                    <Badge variant={selectedFolio.bookingStatus === "checked-out" ? "secondary" : "default"}>
                      {selectedFolio.bookingStatus}
                    </Badge>
                  </div>
                </CardHeader>
                <form onSubmit={handleSave}>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2 sm:col-span-2">
                        <Label htmlFor="edit-room">Room *</Label>
                        <Select value={roomId} onValueChange={setRoomId}>
                          <SelectTrigger id="edit-room"><SelectValue placeholder="Select a room" /></SelectTrigger>
                          <SelectContent>
                            {availableRooms.map((room) => (
                              <SelectItem key={room.id} value={room.id}>{room.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-checkout">Check-out / extend stay *</Label>
                        <Input
                          id="edit-checkout"
                          type="date"
                          min={selectedFolio.checkIn}
                          value={checkOut}
                          onChange={(event) => setCheckOut(event.target.value)}
                          required
                        />
                        <p className="text-xs text-muted-foreground">Choose a new departure date using the calendar to extend the stay.</p>
                      </div>
                      <div className="space-y-2">
                        <Label>Check-in</Label>
                        <Input value={formatDate(selectedFolio.checkIn)} readOnly />
                      </div>
                    </div>

                    <div className="border-t pt-4">
                      <h3 className="mb-3 text-sm font-medium">Guest information</h3>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2 sm:col-span-2">
                          <Label htmlFor="edit-guest-name">Full name *</Label>
                          <Input id="edit-guest-name" value={guest.name} onChange={(event) => updateGuest("name", event.target.value)} maxLength={120} required />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="edit-guest-email">Email (optional)</Label>
                          <Input id="edit-guest-email" type="email" value={guest.email} onChange={(event) => updateGuest("email", event.target.value)} maxLength={254} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="edit-guest-phone">Phone (optional)</Label>
                          <Input id="edit-guest-phone" value={guest.phone} onChange={(event) => updateGuest("phone", event.target.value)} maxLength={64} />
                        </div>
                        <div className="space-y-2 sm:col-span-2">
                          <Label htmlFor="edit-guest-address">Address</Label>
                          <Input id="edit-guest-address" value={guest.address} onChange={(event) => updateGuest("address", event.target.value)} maxLength={255} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="edit-guest-city">City</Label>
                          <Input id="edit-guest-city" value={guest.city} onChange={(event) => updateGuest("city", event.target.value)} maxLength={120} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="edit-guest-state">State / Province</Label>
                          <Input id="edit-guest-state" value={guest.state} onChange={(event) => updateGuest("state", event.target.value)} maxLength={120} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="edit-guest-country">Country</Label>
                          <Input id="edit-guest-country" value={guest.country} onChange={(event) => updateGuest("country", event.target.value)} maxLength={120} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="edit-guest-zip">Postal / Zip code</Label>
                          <Input id="edit-guest-zip" value={guest.zipCode} onChange={(event) => updateGuest("zipCode", event.target.value)} maxLength={32} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="edit-guest-id-type">ID type</Label>
                          <Input id="edit-guest-id-type" value={guest.idType} onChange={(event) => updateGuest("idType", event.target.value)} maxLength={80} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="edit-guest-id-number">ID number</Label>
                          <Input id="edit-guest-id-number" value={guest.idNumber} onChange={(event) => updateGuest("idNumber", event.target.value)} maxLength={120} />
                        </div>
                        <div className="space-y-2 sm:col-span-2">
                          <Label htmlFor="edit-guest-notes">Guest notes</Label>
                          <Textarea id="edit-guest-notes" value={guest.notes} onChange={(event) => updateGuest("notes", event.target.value)} maxLength={2000} rows={3} />
                        </div>
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="justify-between">
                    <p className="text-sm text-muted-foreground">Room total: ${selectedFolio.totalAmount.toLocaleString()}</p>
                    <Button type="submit" disabled={isSaving}>
                      {isSaving ? "Saving..." : "Save Folio"}
                    </Button>
                  </CardFooter>
                </form>
              </Card>

              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Record a payment</CardTitle>
                    <CardDescription>Save a payment to this folio’s transaction history.</CardDescription>
                  </CardHeader>
                  <form onSubmit={handlePayment}>
                    <CardContent className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="payment-amount">Amount *</Label>
                          <Input id="payment-amount" type="number" min="1" step="1" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} required />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="payment-method">Method *</Label>
                          <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                            <SelectTrigger id="payment-method"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="cash">Cash</SelectItem>
                              <SelectItem value="credit_card">Credit card</SelectItem>
                              <SelectItem value="bank_transfer">Bank transfer</SelectItem>
                              <SelectItem value="paypal">PayPal</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="payment-notes">Notes</Label>
                        <Textarea id="payment-notes" value={paymentNotes} onChange={(event) => setPaymentNotes(event.target.value)} maxLength={2000} rows={2} />
                      </div>
                    </CardContent>
                    <CardFooter className="justify-end">
                      <Button type="submit" disabled={isPaying}>
                        {isPaying ? "Recording..." : "Add Payment"}
                      </Button>
                    </CardFooter>
                  </form>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Payment history</CardTitle>
                    <CardDescription>
                      {payments.length} recorded payment{payments.length === 1 ? "" : "s"} · Status: {selectedFolio.paymentStatus}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {payments.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No payments recorded for this folio.</p>
                    ) : (
                      <div className="space-y-3">
                        {payments.map((payment) => (
                          <div key={payment.id} className="flex items-start justify-between gap-3 border-b pb-3 last:border-0 last:pb-0">
                            <div>
                              <p className="font-medium">${payment.amount.toLocaleString()} · {payment.method.replace(/_/g, " ")}</p>
                              <p className="text-xs text-muted-foreground">
                                {new Date(payment.createdAt).toLocaleString()}
                                {payment.notes ? ` · ${payment.notes}` : ""}
                              </p>
                            </div>
                            <Badge variant="outline">{payment.status}</Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </>
      )}
    </div>
    {selectedFolio && (
      <section id="folio-print" className="hidden print:block text-black">
        <header className="mb-6 border-b pb-4">
          <h1 className="text-2xl font-bold">Guest Folio</h1>
          <p className="text-sm">
            {selectedFolio.propertyName} · Folio {selectedFolio.id.slice(0, 8).toUpperCase()}
          </p>
        </header>

        <section className="mb-6">
          <h2 className="mb-2 text-lg font-semibold">Guest information</h2>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            <div><dt className="font-semibold">Name</dt><dd>{selectedFolio.guestName}</dd></div>
            <div><dt className="font-semibold">Email</dt><dd>{selectedFolio.guestEmail || "—"}</dd></div>
            <div><dt className="font-semibold">Phone</dt><dd>{selectedFolio.guestPhone || "—"}</dd></div>
            <div>
              <dt className="font-semibold">Address</dt>
              <dd>
                {[
                  selectedFolio.guestAddress,
                  selectedFolio.guestCity,
                  selectedFolio.guestState,
                  selectedFolio.guestZipCode,
                  selectedFolio.guestCountry,
                ].filter(Boolean).join(", ") || "—"}
              </dd>
            </div>
            <div><dt className="font-semibold">ID type</dt><dd>{selectedFolio.guestIdType || "—"}</dd></div>
            <div><dt className="font-semibold">ID number</dt><dd>{selectedFolio.guestIdNumber || "—"}</dd></div>
            {selectedFolio.guestNotes && (
              <div className="col-span-2"><dt className="font-semibold">Notes</dt><dd>{selectedFolio.guestNotes}</dd></div>
            )}
          </dl>
        </section>

        <section className="mb-6">
          <h2 className="mb-2 text-lg font-semibold">Stay</h2>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            <div><dt className="font-semibold">Room</dt><dd>{selectedFolio.roomName}</dd></div>
            <div><dt className="font-semibold">Booking status</dt><dd>{selectedFolio.bookingStatus}</dd></div>
            <div><dt className="font-semibold">Check-in</dt><dd>{formatDate(selectedFolio.checkIn)}</dd></div>
            <div><dt className="font-semibold">Check-out</dt><dd>{formatDate(selectedFolio.checkOut)}</dd></div>
            <div><dt className="font-semibold">Room total</dt><dd>${selectedFolio.totalAmount.toLocaleString()}</dd></div>
            <div><dt className="font-semibold">Payment status</dt><dd>{selectedFolio.paymentStatus}</dd></div>
          </dl>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">Payment history</h2>
          {payments.length === 0 ? (
            <p className="text-sm">No payments recorded for this folio.</p>
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Method</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Notes</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id} className="border-b">
                    <td className="py-2 pr-3">{new Date(payment.createdAt).toLocaleString()}</td>
                    <td className="py-2 pr-3">{payment.method.replace(/_/g, " ")}</td>
                    <td className="py-2 pr-3">{payment.status}</td>
                    <td className="py-2 pr-3">{payment.notes || "—"}</td>
                    <td className="py-2 text-right">${payment.amount.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th className="pt-3 text-left" colSpan={4}>Total paid</th>
                  <th className="pt-3 text-right">
                    ${payments.reduce((sum, payment) => sum + payment.amount, 0).toLocaleString()}
                  </th>
                </tr>
              </tfoot>
            </table>
          )}
        </section>
      </section>
    )}
    </>
  );
}
