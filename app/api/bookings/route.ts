import { and, asc, desc, eq, gt, lt, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/db";
import { bookings, guests, properties, rooms } from "@/db/schema";
import { BOOKING_SOURCES } from "@/lib/booking-source";
import { requireAuth } from "@/lib/auth-server";

const bookingDateSchema = z.string().refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}, "Enter a valid date");

const bookingInputSchema = z.object({
  propertyId: z.string().uuid(),
  roomId: z.string().uuid(),
  guestId: z.string().uuid().optional(),
  newGuest: z.object({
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
  }).optional(),
  checkIn: bookingDateSchema,
  checkOut: bookingDateSchema,
  adults: z.number().int().min(1).max(20),
  children: z.number().int().min(0).max(20),
  totalAmount: z.number().int().min(0).max(1000000000),
  bookingStatus: z.enum(["confirmed", "pending", "checked-in"]).default("confirmed"),
  source: z.enum(BOOKING_SOURCES).default("direct"),
  notes: z.string().trim().max(2000).nullable().optional(),
}).refine((booking) => booking.checkOut > booking.checkIn, {
  message: "Check-out must be after check-in",
  path: ["checkOut"],
}).refine((booking) => Boolean(booking.guestId) !== Boolean(booking.newGuest), {
  message: "Choose an existing guest or enter a new guest",
  path: ["guestId"],
});

export async function GET() {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const userBookings = await db
      .select({
        id: bookings.id,
        propertyId: bookings.propertyId,
        propertyName: properties.name,
        roomId: bookings.roomId,
        roomName: rooms.name,
        guestId: bookings.guestId,
        guestName: guests.name,
        guestEmail: guests.email,
        guestPhone: guests.phone,
        guestAddress: guests.address,
        guestCity: guests.city,
        guestState: guests.state,
        guestCountry: guests.country,
        guestZipCode: guests.zipCode,
        guestIdType: guests.idType,
        guestIdNumber: guests.idNumber,
        guestNotes: guests.notes,
        checkIn: bookings.checkIn,
        checkOut: bookings.checkOut,
        adults: bookings.adults,
        children: bookings.children,
        totalAmount: bookings.totalAmount,
        paymentStatus: bookings.paymentStatus,
        bookingStatus: bookings.bookingStatus,
        source: bookings.source,
        notes: bookings.notes,
        createdAt: bookings.createdAt,
      })
      .from(bookings)
      .innerJoin(properties, eq(bookings.propertyId, properties.id))
      .innerJoin(rooms, eq(bookings.roomId, rooms.id))
      .innerJoin(guests, eq(bookings.guestId, guests.id))
      .where(eq(properties.userId, session.user.id))
      .orderBy(desc(bookings.createdAt), asc(bookings.checkIn));

    return NextResponse.json({ bookings: userBookings });
  } catch (error) {
    console.error("Failed to load bookings", error);
    return NextResponse.json({ error: "Failed to load bookings" }, { status: 500 });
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

  const parsed = bookingInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check the booking details", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const input = parsed.data;
  try {
    const [room] = await db
      .select({ id: rooms.id, status: rooms.status })
      .from(rooms)
      .innerJoin(properties, eq(rooms.propertyId, properties.id))
      .where(and(
        eq(rooms.id, input.roomId),
        eq(rooms.propertyId, input.propertyId),
        eq(properties.userId, session.user.id),
      ))
      .limit(1);
    if (!room) {
      return NextResponse.json({ error: "Room not found for this property" }, { status: 400 });
    }
    if (room.status === "maintenance") {
      return NextResponse.json(
        { error: "A room in maintenance cannot be booked." },
        { status: 409 },
      );
    }
    if (
      input.bookingStatus === "checked-in" &&
      (room.status === "occupied_clean" || room.status === "occupied_dirty")
    ) {
      return NextResponse.json({ error: "This room is already occupied." }, { status: 409 });
    }
    if (
      input.bookingStatus === "checked-in" &&
      (input.checkIn > new Date().toISOString().slice(0, 10) ||
        input.checkOut <= new Date().toISOString().slice(0, 10))
    ) {
      return NextResponse.json(
        { error: "A guest can only be checked in during their stay dates." },
        { status: 400 },
      );
    }

    if (input.guestId) {
      const [guest] = await db
        .select({ id: guests.id })
        .from(guests)
        .where(and(eq(guests.id, input.guestId), eq(guests.userId, session.user.id)))
        .limit(1);
      if (!guest) {
        return NextResponse.json({ error: "Guest not found" }, { status: 400 });
      }
    }

    const createdBooking = db.transaction((tx) => {
      const [overlap] = tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(and(
          eq(bookings.roomId, input.roomId),
          ne(bookings.bookingStatus, "cancelled"),
          ne(bookings.bookingStatus, "checked-out"),
          lt(bookings.checkIn, input.checkOut),
          gt(bookings.checkOut, input.checkIn),
        ))
        .limit(1)
        .all();
      if (overlap) return null;

      let guestId = input.guestId;
      if (input.newGuest) {
        const now = new Date();
        const [guest] = tx
          .insert(guests)
          .values({
            id: randomUUID(),
            userId: session.user.id,
            name: input.newGuest.name,
            email: input.newGuest.email ?? null,
            phone: input.newGuest.phone ?? null,
            address: input.newGuest.address ?? null,
            city: input.newGuest.city ?? null,
            state: input.newGuest.state ?? null,
            country: input.newGuest.country ?? null,
            zipCode: input.newGuest.zipCode ?? null,
            idType: input.newGuest.idType ?? null,
            idNumber: input.newGuest.idNumber ?? null,
            notes: input.newGuest.notes ?? null,
            createdAt: now,
            updatedAt: now,
          })
          .returning({ id: guests.id })
          .all();
        guestId = guest.id;
      }
      if (!guestId) {
        throw new Error("A guest must be selected or created before saving a booking");
      }

      const now = new Date();
      const [booking] = tx
        .insert(bookings)
        .values({
          id: randomUUID(),
          propertyId: input.propertyId,
          roomId: input.roomId,
          guestId,
          checkIn: input.checkIn,
          checkOut: input.checkOut,
          adults: input.adults,
          children: input.children,
          totalAmount: input.totalAmount,
          paymentStatus: "pending",
          bookingStatus: input.bookingStatus,
          source: input.source,
          notes: input.notes ?? null,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
        .all();
      if (input.bookingStatus === "checked-in") {
        tx.update(rooms)
          .set({ status: "occupied_clean", updatedAt: now })
          .where(eq(rooms.id, input.roomId))
          .run();
      }
      return booking;
    });

    if (!createdBooking) {
      return NextResponse.json(
        { error: "This room already has a booking for those dates." },
        { status: 409 },
      );
    }
    return NextResponse.json({ booking: createdBooking }, { status: 201 });
  } catch (error) {
    console.error("Failed to create booking", error);
    return NextResponse.json({ error: "Failed to create booking" }, { status: 500 });
  }
}
