import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { guests } from "@/db/schema";
import { requireAuth } from "@/lib/auth-server";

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
    const [deletedContact] = await db
      .delete(guests)
      .where(and(eq(guests.id, id), eq(guests.userId, session.user.id)))
      .returning({ id: guests.id });

    if (!deletedContact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete contact", error);
    return NextResponse.json({ error: "Failed to delete contact" }, { status: 500 });
  }
}
