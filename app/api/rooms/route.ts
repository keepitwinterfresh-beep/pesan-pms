import { and, asc, eq, gte, lte, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/db";
import { bookings, guests, properties, rooms } from "@/db/schema";
import { normalizeRoomStatus, ROOM_STATUSES } from "@/lib/room-status";
import { requireAuth } from "@/lib/auth-server";

const roomInputSchema = z.object({
  propertyId: z.string().uuid(),
  type: z.enum(["K", "Q", "DB"]),
  capacity: z.number().int().min(1).max(1000),
  rate: z.number().int().min(0).max(100000000),
  status: z.enum(ROOM_STATUSES),
  description: z.string().trim().max(2000).nullable().optional(),
});

export async function GET() {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const userRooms = await db
      .select({
        id: rooms.id,
        propertyId: rooms.propertyId,
        propertyName: properties.name,
        name: rooms.name,
        type: rooms.type,
        capacity: rooms.capacity,
        rate: rooms.rate,
        description: rooms.description,
        status: rooms.status,
      })
      .from(rooms)
      .innerJoin(properties, eq(rooms.propertyId, properties.id))
      .where(eq(properties.userId, session.user.id))
      .orderBy(asc(properties.name), asc(rooms.name));

    const today = new Date().toISOString().slice(0, 10);
    const currentStays = await db
      .select({
        roomId: bookings.roomId,
        guestName: guests.name,
        checkOutDate: bookings.checkOut,
      })
      .from(bookings)
      .innerJoin(properties, eq(bookings.propertyId, properties.id))
      .innerJoin(guests, eq(bookings.guestId, guests.id))
      .where(and(
        eq(properties.userId, session.user.id),
        ne(bookings.bookingStatus, "cancelled"),
        lte(bookings.checkIn, today),
        gte(bookings.checkOut, today),
      ))
      .orderBy(asc(bookings.checkOut));
    const stayByRoom = new Map<string, (typeof currentStays)[number]>();
    for (const stay of currentStays) {
      if (!stayByRoom.has(stay.roomId)) stayByRoom.set(stay.roomId, stay);
    }

    return NextResponse.json({
      rooms: userRooms.map((room) => ({
        ...room,
        status: normalizeRoomStatus(room.status),
        currentGuestName: stayByRoom.get(room.id)?.guestName ?? null,
        checkOutDate: stayByRoom.get(room.id)?.checkOutDate ?? null,
      })),
    });
  } catch (error) {
    console.error("Failed to load rooms", error);
    return NextResponse.json({ error: "Failed to load rooms" }, { status: 500 });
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

  const parsed = roomInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check the room details", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const [property] = await db
      .select({ id: properties.id })
      .from(properties)
      .where(and(eq(properties.id, parsed.data.propertyId), eq(properties.userId, session.user.id)))
      .limit(1);
    if (!property) {
      return NextResponse.json({ error: "Property not found" }, { status: 400 });
    }

    const sameTypeRooms = await db
      .select({ id: rooms.id })
      .from(rooms)
      .where(and(eq(rooms.propertyId, parsed.data.propertyId), eq(rooms.type, parsed.data.type)));

    const now = new Date();
    const [room] = await db
      .insert(rooms)
      .values({
        ...parsed.data,
        id: randomUUID(),
        name: `${parsed.data.type}-${String(sameTypeRooms.length + 1).padStart(2, "0")}`,
        description: parsed.data.description ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json({ room }, { status: 201 });
  } catch (error) {
    console.error("Failed to create room", error);
    return NextResponse.json({ error: "Failed to create room" }, { status: 500 });
  }
}
