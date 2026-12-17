import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { bookings, properties, rooms } from "@/db/schema";
import { ROOM_STATUSES } from "@/lib/room-status";
import { requireAuth } from "@/lib/auth-server";

const roomStatusSchema = z.object({
  status: z.enum(ROOM_STATUSES),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = roomStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a valid room status" }, { status: 400 });
  }

  try {
    const [ownedRoom] = await db
      .select({ id: rooms.id })
      .from(rooms)
      .innerJoin(properties, eq(rooms.propertyId, properties.id))
      .where(and(eq(rooms.id, id), eq(properties.userId, session.user.id)))
      .limit(1);
    if (!ownedRoom) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const [updatedRoom] = await db
      .update(rooms)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(rooms.id, id))
      .returning();

    return NextResponse.json({ room: updatedRoom });
  } catch (error) {
    console.error("Failed to update room status", error);
    return NextResponse.json({ error: "Failed to update room status" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  try {
    const [ownedRoom] = await db
      .select({ id: rooms.id })
      .from(rooms)
      .innerJoin(properties, eq(rooms.propertyId, properties.id))
      .where(and(eq(rooms.id, id), eq(properties.userId, session.user.id)))
      .limit(1);
    if (!ownedRoom) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const [existingBooking] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(eq(bookings.roomId, id))
      .limit(1);
    if (existingBooking) {
      return NextResponse.json(
        { error: "This room has booking history and cannot be deleted." },
        { status: 409 },
      );
    }

    await db.delete(rooms).where(eq(rooms.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete room", error);
    return NextResponse.json({ error: "Failed to delete room" }, { status: 500 });
  }
}
