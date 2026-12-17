import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { bookings, payments, properties, rooms } from "@/db/schema";
import { requireAuth } from "@/lib/auth-server";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  try {
    const deletedProperty = db.transaction((tx) => {
      const [property] = tx
        .select({ id: properties.id })
        .from(properties)
        .where(and(eq(properties.id, id), eq(properties.userId, session.user.id)))
        .limit(1)
        .all();

      if (!property) return false;

      const propertyBookingIds = tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(eq(bookings.propertyId, id));

      tx.delete(payments)
        .where(inArray(payments.bookingId, propertyBookingIds))
        .run();
      tx.delete(bookings).where(eq(bookings.propertyId, id)).run();
      tx.delete(rooms).where(eq(rooms.propertyId, id)).run();
      tx.delete(properties).where(eq(properties.id, id)).run();

      return true;
    });

    if (!deletedProperty) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete property", error);
    return NextResponse.json(
      { error: "Failed to delete property" },
      { status: 500 }
    );
  }
}
