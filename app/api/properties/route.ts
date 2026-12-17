import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { properties } from "@/db/schema";
import { requireAuth } from "@/lib/auth-server";
import { desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";

const propertyInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  type: z.enum(["hotel", "homestay", "villa", "apartment", "other"]),
  address: z.string().trim().min(1).max(255),
  city: z.string().trim().min(1).max(120),
  state: z.string().trim().max(120).nullable().optional(),
  country: z.string().trim().max(120).nullable().optional(),
  zipCode: z.string().trim().max(32).nullable().optional(),
  phone: z.string().trim().max(64).nullable().optional(),
  email: z.string().trim().max(254).nullable().optional(),
  website: z.string().trim().max(255).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  roomCount: z.number().int().min(1).max(10000),
});

export async function GET() {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const userProperties = await db
      .select()
      .from(properties)
      .where(eq(properties.userId, session.user.id))
      .orderBy(desc(properties.createdAt));

    return NextResponse.json({ properties: userProperties });
  } catch (error) {
    console.error("Failed to load properties", error);
    return NextResponse.json(
      { error: "Failed to load properties" },
      { status: 500 }
    );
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

  const parsed = propertyInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check the property details", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const now = new Date();
    const [property] = await db
      .insert(properties)
      .values({
        ...parsed.data,
        country: parsed.data.country ?? "",
        id: randomUUID(),
        userId: session.user.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json({ property }, { status: 201 });
  } catch (error) {
    console.error("Failed to create property", error);
    return NextResponse.json(
      { error: "Failed to create property" },
      { status: 500 }
    );
  }
}
