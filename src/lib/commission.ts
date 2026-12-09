import { asc, gt } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

// เซลล์ = พนักงานที่ตั้ง % commission ไว้ (> 0) — ใช้เป็นตัวเลือกช่อง "เซลล์ที่ดูแล"
export const listSalesUsers = () =>
  db
    .select({ id: users.id, name: users.name, commissionPct: users.commissionPct, active: users.active })
    .from(users)
    .where(gt(users.commissionPct, 0))
    .orderBy(asc(users.name));

export type SalesUser = Awaited<ReturnType<typeof listSalesUsers>>[number];

// เซลล์ของออเดอร์ = ที่ตั้งในออเดอร์ (ถ้ามี) ไม่งั้นใช้เซลล์ของลูกค้า
export const salesUserIdOf = (o: { salesUserId: number | null; customer?: { salesUserId: number | null } | null }) =>
  o.salesUserId ?? o.customer?.salesUserId ?? null;
