import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/db";
import { guests, properties, sales } from "@/db/schema";
import { requireAuth } from "@/lib/auth-server";

const saleInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.enum(["product", "service", "other"]),
  quantity: z.number().int().min(1).max(1000000),
  amount: z.number().finite().min(0).max(1000000000),
  status: z.enum(["completed", "pending", "cancelled"]),
  description: z.string().trim().max(2000).nullable().optional(),
  propertyId: z.string().uuid().nullable().optional(),
  customerId: z.string().uuid().nullable().optional(),
});

export async function GET() {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const userSales = await db
      .select({
        id: sales.id,
        name: sales.name,
        category: sales.category,
        quantity: sales.quantity,
        amount: sales.amount,
        status: sales.status,
        description: sales.description,
        propertyId: sales.propertyId,
        propertyName: properties.name,
        customerId: sales.customerId,
        customerName: guests.name,
        createdAt: sales.createdAt,
      })
      .from(sales)
      .leftJoin(properties, eq(sales.propertyId, properties.id))
      .leftJoin(guests, eq(sales.customerId, guests.id))
      .where(eq(sales.userId, session.user.id))
      .orderBy(desc(sales.createdAt));

    return NextResponse.json({ sales: userSales });
  } catch (error) {
    console.error("Failed to load sales", error);
    return NextResponse.json({ error: "Failed to load sales" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = saleInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check the sale details", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { propertyId, customerId, ...saleDetails } = parsed.data;
  try {
    if (propertyId) {
      const [property] = await db
        .select({ id: properties.id })
        .from(properties)
        .where(and(eq(properties.id, propertyId), eq(properties.userId, session.user.id)))
        .limit(1);
      if (!property) {
        return NextResponse.json({ error: "Property not found" }, { status: 400 });
      }
    }

    if (customerId) {
      const [customer] = await db
        .select({ id: guests.id })
        .from(guests)
        .where(and(eq(guests.id, customerId), eq(guests.userId, session.user.id)))
        .limit(1);
      if (!customer) {
        return NextResponse.json({ error: "Customer not found" }, { status: 400 });
      }
    }

    const now = new Date();
    const [sale] = await db
      .insert(sales)
      .values({
        ...saleDetails,
        id: randomUUID(),
        userId: session.user.id,
        propertyId: propertyId ?? null,
        customerId: customerId ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json({ sale }, { status: 201 });
  } catch (error) {
    console.error("Failed to create sale", error);
    return NextResponse.json({ error: "Failed to create sale" }, { status: 500 });
  }
}
