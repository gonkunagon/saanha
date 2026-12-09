import { asc, gt } from "drizzle-orm";
import { db } from "@/db";
import { bankAccounts, users } from "@/db/schema";
import { formatAccountNo } from "./banks";

// เซลล์ = พนักงานที่ตั้ง % commission ไว้ (> 0)
export const listSalesUsers = () =>
  db
    .select({ id: users.id, name: users.name, commissionPct: users.commissionPct, active: users.active })
    .from(users)
    .where(gt(users.commissionPct, 0))
    .orderBy(asc(users.name));

// บัญชีรับเงินทั้งหมด (รวมที่ปิดใช้งาน — รายการเก่ายังอ้างถึงได้)
export const listBankAccounts = () => db.select().from(bankAccounts).orderBy(asc(bankAccounts.id));

// ชื่อบัญชีสำหรับแสดง / เก็บในรายการรับเงิน เช่น "กสิกรไทย (KBank) · 123-4-56789-0"
export const accountLabel = (a: { bank: string; accountNo: string }) => `${a.bank} · ${formatAccountNo(a.accountNo)}`;
