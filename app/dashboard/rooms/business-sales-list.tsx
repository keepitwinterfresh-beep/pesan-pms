"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

type SaleRecord = {
  id: string;
  name: string;
  category: string;
  quantity: number;
  amount: number;
  status: string;
  propertyName: string | null;
  customerName: string | null;
  createdAt: string;
};

export function BusinessSalesList() {
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadSales() {
      try {
        const response = await fetch("/api/sales");
        const result: { sales?: SaleRecord[]; error?: string } = await response.json();
        if (!response.ok) throw new Error(result.error || "Failed to load sales");
        if (!Array.isArray(result.sales)) throw new Error("Sales list is invalid");
        if (!cancelled) setSales(result.sales);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load sales");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadSales();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredSales = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return sales;
    return sales.filter((sale) =>
      [sale.name, sale.category, sale.status, sale.propertyName, sale.customerName]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(query)),
    );
  }, [sales, search]);

  async function deleteSale(sale: SaleRecord) {
    if (!window.confirm(`Delete sale "${sale.name}"?`)) return;
    setError("");
    try {
      const response = await fetch(`/api/sales/${encodeURIComponent(sale.id)}`, {
        method: "DELETE",
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to delete sale");
      setSales((current) => current.filter((item) => item.id !== sale.id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Failed to delete sale");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">Sales</h3>
          <p className="text-sm text-muted-foreground">Manage your business sales.</p>
        </div>
        <Button asChild>
          <Link href="/dashboard/rooms/add"><Plus className="mr-2 h-4 w-4" />Add Sale</Link>
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4">
            <CardTitle>All Sales</CardTitle>
            <Input
              className="max-w-64"
              placeholder="Search sales..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <CardDescription>{sales.length} sales</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sale</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Property</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSales.map((sale) => (
                <TableRow key={sale.id}>
                  <TableCell className="font-medium">{sale.name}</TableCell>
                  <TableCell className="capitalize">{sale.category}</TableCell>
                  <TableCell>{sale.propertyName || "—"}</TableCell>
                  <TableCell>{sale.customerName || "—"}</TableCell>
                  <TableCell>{sale.quantity}</TableCell>
                  <TableCell>
                    {new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(sale.amount)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={sale.status === "completed" ? "default" : sale.status === "pending" ? "secondary" : "destructive"}>
                      {sale.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${sale.name}`}
                      onClick={() => void deleteSale(sale)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && filteredSales.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="py-6 text-center text-muted-foreground">
                    {sales.length === 0 ? "No sales yet." : "No sales match your search."}
                  </TableCell>
                </TableRow>
              )}
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={8} className="py-6 text-center text-muted-foreground">
                    Loading sales...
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
