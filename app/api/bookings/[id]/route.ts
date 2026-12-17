import { and, eq, gt, lt, ne, sum } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { bookings, guests, payments, properties, rooms } from "@/db/schema";
import { requireAuth } from "@/lib/auth-server";

const bookingDateSchema = z.string().refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}, "Enter a valid date");

const guestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254).nullable().optional(),
  phone: z.string().trim().min(1).max(64).nullable().optional(),
  address: z.string().trim().max(255).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  state: z.string().trim().max(120).nullable().optional(),
  country: z.string().trim().max(120).nullable().optional(),
  zipCode: z.string().trim().max(32).nullable().optional(),
  idType: z.string().trim().max(80).nullable().optional(),
  idNumber: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

const bookingUpdateSchema = z.object({
  roomId: z.string().uuid().optional(),
  checkOut: bookingDateSchema.optional(),
  bookingStatus: z.enum(["confirmed", "pending", "checked-in", "checked-out", "cancelled"]).optional(),
  guest: guestSchema.optional(),
}).refine((update) => Object.keys(update).length > 0, "Provide at least one update");

type UpdateOutcome =
  | { status: 200; booking: typeof bookings.$inferSelect }
  | { status: 400 | 404 | 409; error: string };

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const parsed = bookingUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check the folio details", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { id } = await params;
  try {
    const outcome = db.transaction((tx): UpdateOutcome => {
      const [current] = tx
        .select({
          id: bookings.id,
          propertyId: bookings.propertyId,
          roomId: bookings.roomId,
          guestId: bookings.guestId,
          checkIn: bookings.checkIn,
          checkOut: bookings.checkOut,
          totalAmount: bookings.totalAmount,
          bookingStatus: bookings.bookingStatus,
        })
        .from(bookings)
        .innerJoin(properties, eq(bookings.propertyId, properties.id))
        .where(and(eq(bookings.id, id), eq(properties.userId, session.user.id)))
        .limit(1)
        .all();

      if (!current) return { status: 404, error: "Folio not found" };

      const nextRoomId = parsed.data.roomId ?? current.roomId;
      const nextCheckOut = parsed.data.checkOut ?? current.checkOut;
      const nextBookingStatus = parsed.data.bookingStatus ?? current.bookingStatus;
      if (nextCheckOut <= current.checkIn) {
        return { status: 400, error: "Check-out must be after check-in" };
      }

      const today = new Date().toISOString().slice(0, 10);
      if (nextBookingStatus === "checked-out" && current.checkIn > today) {
        return { status: 400, error: "A guest cannot check out before their check-in date." };
      }
      if (
        nextBookingStatus === "checked-in" &&
        (current.checkIn > today || nextCheckOut <= today)
      ) {
        return { status: 400, error: "A guest can only be checked in during their stay dates." };
      }

      const [room] = tx
        .select({ id: rooms.id, status: rooms.status, rate: rooms.rate })
        .from(rooms)
        .innerJoin(properties, eq(rooms.propertyId, properties.id))
        .where(and(
          eq(rooms.id, nextRoomId),
          eq(rooms.propertyId, current.propertyId),
          eq(properties.userId, session.user.id),
        ))
        .limit(1)
        .all();
      if (!room) return { status: 400, error: "Room not found for this property" };
      if (nextRoomId !== current.roomId && room.status === "maintenance") {
        return { status: 409, error: "A room in maintenance cannot be assigned." };
      }
      if (
        nextRoomId !== current.roomId &&
        current.bookingStatus === "checked-in" &&
        (room.status === "occupied_clean" || room.status === "occupied_dirty")
      ) {
        return { status: 409, error: "This room is already occupied." };
      }

      const [overlap] = tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(and(
          eq(bookings.roomId, nextRoomId),
          ne(bookings.id, current.id),
          ne(bookings.bookingStatus, "cancelled"),
          ne(bookings.bookingStatus, "checked-out"),
          lt(bookings.checkIn, nextCheckOut),
          gt(bookings.checkOut, current.checkIn),
        ))
        .limit(1)
        .all();
      if (overlap) {
        return { status: 409, error: "This room already has a booking for those dates." };
      }

      const [currentRoom] = tx
        .select({ rate: rooms.rate })
        .from(rooms)
        .where(eq(rooms.id, current.roomId))
        .limit(1)
        .all();
      const currentNights =
        (Date.parse(`${current.checkOut}T00:00:00.000Z`) -
          Date.parse(`${current.checkIn}T00:00:00.000Z`)) /
        86400000;
      const nextNights =
        (Date.parse(`${nextCheckOut}T00:00:00.000Z`) -
          Date.parse(`${current.checkIn}T00:00:00.000Z`)) /
        86400000;
      const nextTotalAmount = Math.max(
        0,
        current.totalAmount + room.rate * nextNights - currentRoom.rate * currentNights,
      );
      if (nextTotalAmount > 1000000000) {
        return { status: 400, error: "The updated stay total is too large." };
      }

      const now = new Date();
      if (parsed.data.guest) {
        const [guest] = tx
          .select({ id: guests.id })
          .from(guests)
          .where(and(
            eq(guests.id, current.guestId),
            eq(guests.userId, session.user.id),
          ))
          .limit(1)
          .all();
        if (!guest) return { status: 404, error: "Guest not found" };

        tx.update(guests)
          .set({
            name: parsed.data.guest.name,
            email: parsed.data.guest.email ?? null,
            phone: parsed.data.guest.phone ?? null,
            address: parsed.data.guest.address ?? null,
            city: parsed.data.guest.city ?? null,
            state: parsed.data.guest.state ?? null,
            country: parsed.data.guest.country ?? null,
            zipCode: parsed.data.guest.zipCode ?? null,
            idType: parsed.data.guest.idType ?? null,
            idNumber: parsed.data.guest.idNumber ?? null,
            notes: parsed.data.guest.notes ?? null,
            updatedAt: now,
          })
          .where(eq(guests.id, current.guestId))
          .run();
      }

      const wasCheckedIn = current.bookingStatus === "checked-in";
      const isCheckedIn =
        nextBookingStatus === "checked-in" &&
        current.checkIn <= today &&
        nextCheckOut > today;
      const [paymentTotal] = tx
        .select({ amount: sum(payments.amount) })
        .from(payments)
        .where(eq(payments.bookingId, current.id))
        .all();
      const totalPaid = Number(paymentTotal.amount ?? 0);
      const paymentStatus =
        totalPaid >= nextTotalAmount ? "paid" : totalPaid > 0 ? "partial" : "pending";

      tx.update(bookings)
        .set({
          roomId: nextRoomId,
          checkOut: nextCheckOut,
          totalAmount: nextTotalAmount,
          paymentStatus,
          bookingStatus: nextBookingStatus,
          updatedAt: now,
        })
        .where(eq(bookings.id, current.id))
        .run();

      if (nextBookingStatus === "checked-out" ||
          (wasCheckedIn && (nextRoomId !== current.roomId || !isCheckedIn))) {
        tx.update(rooms)
          .set({ status: "vacant_dirty", updatedAt: now })
          .where(eq(rooms.id, current.roomId))
          .run();
      }
      if (isCheckedIn) {
        tx.update(rooms)
          .set({ status: "occupied_clean", updatedAt: now })
          .where(eq(rooms.id, nextRoomId))
          .run();
      }

      const [booking] = tx
        .select()
        .from(bookings)
        .where(eq(bookings.id, current.id))
        .limit(1)
        .all();
      return { status: 200, booking };
    });

    return outcome.status === 200
      ? NextResponse.json({ booking: outcome.booking })
      : NextResponse.json({ error: outcome.error }, { status: outcome.status });
  } catch (error) {
    console.error("Failed to update folio", error);
    return NextResponse.json({ error: "Failed to update folio" }, { status: 500 });
  }
}
