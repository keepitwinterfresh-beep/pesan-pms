import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { sales } from "@/db/schema";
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
    const [deletedSale] = await db
      .delete(sales)
      .where(and(eq(sales.id, id), eq(sales.userId, session.user.id)))
      .returning({ id: sales.id });

    if (!deletedSale) {
      return NextResponse.json({ error: "Sale not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete sale", error);
    return NextResponse.json({ error: "Failed to delete sale" }, { status: 500 });
  }
}
