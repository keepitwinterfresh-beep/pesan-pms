import { and, desc, eq, sum } from "drizzle-orm";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/db";
import { bookings, payments, properties } from "@/db/schema";
import { requireAuth } from "@/lib/auth-server";

const paymentInputSchema = z.object({
  bookingId: z.string().uuid(),
  amount: z.number().int().min(1).max(1000000000),
  method: z.enum(["cash", "credit_card", "bank_transfer", "paypal", "other"]),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export async function GET(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const bookingId = new URL(request.url).searchParams.get("bookingId");
  if (bookingId && !z.string().uuid().safeParse(bookingId).success) {
    return NextResponse.json({ error: "Invalid booking ID" }, { status: 400 });
  }

  try {
    const query = db
      .select({
        id: payments.id,
        bookingId: payments.bookingId,
        amount: payments.amount,
        method: payments.method,
        status: payments.status,
        notes: payments.notes,
        createdAt: payments.createdAt,
      })
      .from(payments)
      .innerJoin(bookings, eq(payments.bookingId, bookings.id))
      .innerJoin(properties, eq(bookings.propertyId, properties.id))
      .where(and(
        eq(properties.userId, session.user.id),
        ...(bookingId ? [eq(payments.bookingId, bookingId)] : []),
      ))
      .orderBy(desc(payments.createdAt));
    const paymentRecords = await query;
    return NextResponse.json({ payments: paymentRecords });
  } catch (error) {
    console.error("Failed to load payment records", error);
    return NextResponse.json({ error: "Failed to load payment records" }, { status: 500 });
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

  const parsed = paymentInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check the payment details", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const result = db.transaction((tx) => {
      const [booking] = tx
        .select({ id: bookings.id, totalAmount: bookings.totalAmount })
        .from(bookings)
        .innerJoin(properties, eq(bookings.propertyId, properties.id))
        .where(and(
          eq(bookings.id, parsed.data.bookingId),
          eq(properties.userId, session.user.id),
        ))
        .limit(1)
        .all();
      if (!booking) return null;

      const now = new Date();
      const [payment] = tx
        .insert(payments)
        .values({
          id: randomUUID(),
          bookingId: booking.id,
          amount: parsed.data.amount,
          method: parsed.data.method,
          status: "completed",
          notes: parsed.data.notes ?? null,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
        .all();

      const [paymentTotal] = tx
        .select({ amount: sum(payments.amount) })
        .from(payments)
        .where(eq(payments.bookingId, booking.id))
        .all();
      const totalPaid = Number(paymentTotal.amount ?? 0);
      const paymentStatus = totalPaid >= booking.totalAmount ? "paid" : "partial";
      tx.update(bookings)
        .set({ paymentStatus, updatedAt: now })
        .where(eq(bookings.id, booking.id))
        .run();

      return { payment, paymentStatus };
    });

    if (!result) {
      return NextResponse.json({ error: "Folio not found" }, { status: 404 });
    }
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Failed to create payment record", error);
    return NextResponse.json({ error: "Failed to create payment record" }, { status: 500 });
  }
}
