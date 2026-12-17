import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { guests } from "@/db/schema";
import { requireAuth } from "@/lib/auth-server";
import { randomUUID } from "node:crypto";

const contactInputSchema = z.object({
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

export async function GET() {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const contacts = await db
      .select()
      .from(guests)
      .where(eq(guests.userId, session.user.id))
      .orderBy(desc(guests.createdAt));

    return NextResponse.json({ contacts });
  } catch (error) {
    console.error("Failed to load contacts", error);
    return NextResponse.json({ error: "Failed to load contacts" }, { status: 500 });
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

  const parsed = contactInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check the contact details", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const now = new Date();
    const [contact] = await db
      .insert(guests)
      .values({
        ...parsed.data,
        email: parsed.data.email ?? null,
        phone: parsed.data.phone ?? null,
        id: randomUUID(),
        userId: session.user.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json({ contact }, { status: 201 });
  } catch (error) {
    console.error("Failed to create contact", error);
    return NextResponse.json({ error: "Failed to create contact" }, { status: 500 });
  }
}
