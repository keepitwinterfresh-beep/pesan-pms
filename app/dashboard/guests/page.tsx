"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAppMode } from "@/components/app-mode-provider";

type ContactRecord = {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string | null;
  city: string | null;
  country: string | null;
  createdAt: string;
};

export default function GuestsPage() {
  const { mode } = useAppMode();
  const isBusiness = mode === "business";
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadContacts() {
      try {
        const response = await fetch("/api/contacts");
        const result: { contacts?: ContactRecord[]; error?: string } = await response.json();
        if (!response.ok) throw new Error(result.error || "Failed to load contacts");
        if (!Array.isArray(result.contacts)) throw new Error("Contact list is invalid");
        if (!cancelled) setContacts(result.contacts);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load contacts");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadContacts();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredContacts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return contacts;
    return contacts.filter((contact) =>
      [contact.name, contact.email, contact.phone, contact.address, contact.city, contact.country]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(query)),
    );
  }, [contacts, search]);

  async function deleteContact(contact: ContactRecord) {
    const label = isBusiness ? "customer" : "guest";
    if (!window.confirm(`Delete ${label} "${contact.name}"?`)) return;
    setError("");

    try {
      const response = await fetch(`/api/contacts/${encodeURIComponent(contact.id)}`, {
        method: "DELETE",
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error || `Failed to delete ${label}`);
      setContacts((current) => current.filter((item) => item.id !== contact.id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : `Failed to delete ${label}`);
    }
  }

  const noun = isBusiness ? "Customer" : "Guest";
  const plural = isBusiness ? "Customers" : "Guests";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">{plural}</h3>
          <p className="text-sm text-muted-foreground">Manage {plural.toLowerCase()} and contact details.</p>
        </div>
        <Button asChild>
          <Link href="/dashboard/guests/add"><UserPlus className="mr-2 h-4 w-4" />Add {noun}</Link>
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4">
            <CardTitle>All {plural}</CardTitle>
            <Input
              className="max-w-64"
              placeholder={`Search ${plural.toLowerCase()}...`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <CardDescription>{contacts.length} {plural.toLowerCase()}</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredContacts.map((contact) => (
                <TableRow key={contact.id}>
                  <TableCell className="font-medium">{contact.name}</TableCell>
                  <TableCell>{contact.email}</TableCell>
                  <TableCell>{contact.phone}</TableCell>
                  <TableCell>{[contact.city, contact.country].filter(Boolean).join(", ") || "—"}</TableCell>
                  <TableCell>{new Date(contact.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${noun.toLowerCase()} ${contact.name}`}
                      onClick={() => void deleteContact(contact)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && filteredContacts.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-6 text-center text-muted-foreground">
                    {contacts.length === 0
                      ? `No ${plural.toLowerCase()} yet.`
                      : `No ${plural.toLowerCase()} match your search.`}
                  </TableCell>
                </TableRow>
              )}
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={6} className="py-6 text-center text-muted-foreground">
                    Loading {plural.toLowerCase()}...
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
