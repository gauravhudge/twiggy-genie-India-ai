import { NextResponse } from "next/server";
import { requireUser } from "@/backend/lib/auth";
import { createOrderPreview } from "@/backend/lib/orderService";

export async function POST(req: Request) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json().catch(() => ({}));
    const result = await createOrderPreview(user, body);
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Preview failed" }, { status: 400 });
  }
}