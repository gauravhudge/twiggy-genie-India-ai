import { NextResponse } from "next/server";
import sql from "@/backend/lib/db";
import { requireUser } from "@/backend/lib/auth";
import { advanceOrderStatus } from "@/backend/lib/orderSimulator";


export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;

  const rows = await sql`
    SELECT * FROM orders WHERE id = ${id} AND user_id = ${user.id} LIMIT 1
  `;
  if (!rows.length) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  await advanceOrderStatus(id);
  const fresh = await sql`SELECT * FROM orders WHERE id = ${id} LIMIT 1`;
  const items = await sql`SELECT * FROM order_items WHERE order_id = ${id}`;
  const events = await sql`
    SELECT * FROM order_events WHERE order_id = ${id} ORDER BY created_at ASC
  `;

  return NextResponse.json({ order: fresh[0], items, events });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;

  const rows = await sql`
    SELECT * FROM orders WHERE id = ${id} AND user_id = ${user.id} LIMIT 1
  `;
  if (!rows.length) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  // Do not advance the simulator before cancellation. The previous sequence
  // could move a fresh order to PREPARING before checking eligibility.
  const updated = await sql`
    UPDATE orders
    SET status = 'CANCELLED', status_updated_at = NOW()
    WHERE id = ${id}
      AND user_id = ${user.id}
      AND status IN ('PLACED', 'ACCEPTED')
    RETURNING *
  `;
  if (!updated.length) {
    const current = await sql`
      SELECT status FROM orders WHERE id = ${id} AND user_id = ${user.id} LIMIT 1
    `;
    const status = current[0]?.status || "UNKNOWN";
    return NextResponse.json(
      { error: status === "CANCELLED" ? "Order already cancelled" : `Cannot cancel order in status ${status}` },
      { status: 409 }
    );
  }
  await sql`
    INSERT INTO order_events (order_id, status) VALUES (${id}, 'CANCELLED')
  `;
  return NextResponse.json({ order: updated[0] });
}
