import Link from "next/link";
import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { payments } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { Card } from "@/components/admin/ui";
import { formatMoney } from "@/lib/money";
import { accountLabel, listBankAccounts, listSalesUsers } from "@/lib/commission";

// Commission เซลล์ (เฉพาะแอดมิน) — สรุปยอดรายเดือน
// commission = ยอดที่ลูกค้าโอนเข้าบัญชีรับเงินของเซลล์ในเดือนนั้น (ตามวันที่โอน เวลาไทย) × % ของเซลล์
// นับทุกรายการรับเงิน (ค่าสินค้า + ค่าขนส่ง) ที่เลือกบัญชีไว้ตอนบันทึก · % ใช้ค่าปัจจุบันในหน้าพนักงาน

const monthKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }).slice(0, 7); // YYYY-MM
const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("th-TH", { month: "long", year: "numeric", timeZone: "Asia/Bangkok" });
};
const r2 = (n: number) => Math.round(n * 100) / 100;
const baht = (n: number) => formatMoney(r2(n), "THB");
// ยอดโอนเป็นบาท: โอนเป็นหยวน (มีเรท) = หยวน × เรท
const thbOf = (p: { amount: number; currency: string; rate: number | null }) =>
  p.currency === "THB" ? p.amount : p.rate != null ? p.amount * p.rate : 0;

export default async function CommissionPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [sales, accounts] = await Promise.all([listSalesUsers(), listBankAccounts()]);
  // รายการรับเงินจากลูกค้าที่ระบุบัญชีรับเงินไว้
  const received = await db
    .select({ accountId: payments.accountId, amount: payments.amount, currency: payments.currency, rate: payments.rate, paidAt: payments.paidAt })
    .from(payments)
    .where(and(eq(payments.direction, "in"), isNotNull(payments.accountId)));

  const months = [...new Set([monthKey(new Date()), ...received.map((p) => monthKey(p.paidAt))])].sort().reverse();
  const month = sp.m && months.includes(sp.m) ? sp.m : months[0];
  const inMonth = received.filter((p) => monthKey(p.paidAt) === month);

  const rows = sales.map((u) => {
    const mine = accounts.filter((a) => a.salesUserId === u.id);
    const ids = new Set(mine.map((a) => a.id));
    const list = inMonth.filter((p) => ids.has(p.accountId!));
    const total = r2(list.reduce((s, p) => s + thbOf(p), 0));
    const pct = u.commissionPct ?? 0;
    return { u, accounts: mine, count: list.length, total, pct, commission: r2((total * pct) / 100) };
  });
  const sum = (pick: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + pick(r), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Commission เซลล์</h1>
        <form className="flex items-center gap-2 text-sm">
          <label htmlFor="m" className="text-gray-600">เดือน</label>
          <select id="m" name="m" defaultValue={month} className="input w-48 py-1.5">
            {months.map((k) => <option key={k} value={k}>{monthLabel(k)}</option>)}
          </select>
          <button className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 hover:bg-gray-100">ดู</button>
        </form>
      </div>

      <Card title={`สรุป Commission · ${monthLabel(month)}`}>
        {sales.length === 0 ? (
          <p className="text-sm text-gray-600">
            ยังไม่มีเซลล์ — ไปที่ <Link href="/admin/users" className="text-brand-600 hover:underline">พนักงาน</Link> ใส่ % commission ให้เซลล์
            แล้วเพิ่ม &quot;บัญชีรับเงิน&quot; ของเซลล์แต่ละคน
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-gray-500">
                <tr className="[&>th]:py-2 [&>th]:pr-4 [&>th]:whitespace-nowrap">
                  <th>เซลล์</th>
                  <th>บัญชีรับเงิน</th>
                  <th className="text-right">ยอดโอนเข้า</th>
                  <th className="text-right">%</th>
                  <th className="text-right">Commission</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.u.id} className="border-t border-gray-100 align-top [&>td]:py-2.5 [&>td]:pr-4">
                    <td className="font-medium whitespace-nowrap">
                      {r.u.name}
                      {!r.u.active && <span className="ml-1 text-xs text-gray-400">(ปิดใช้งาน)</span>}
                    </td>
                    <td className="text-gray-600">
                      {r.accounts.length === 0 ? (
                        <span className="text-xs text-amber-700">ยังไม่ได้ผูกบัญชี</span>
                      ) : (
                        r.accounts.map((a) => <span key={a.id} className="block text-xs">{accountLabel(a)}</span>)
                      )}
                    </td>
                    <td className="text-right whitespace-nowrap">
                      {baht(r.total)}
                      <span className="block text-xs text-gray-500">{r.count} รายการ</span>
                    </td>
                    <td className="text-right whitespace-nowrap">{r.pct}%</td>
                    <td className="text-right text-base font-bold whitespace-nowrap text-emerald-700">{baht(r.commission)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-gray-300 font-semibold">
                <tr className="[&>td]:py-2 [&>td]:pr-4">
                  <td colSpan={2}>รวม</td>
                  <td className="text-right whitespace-nowrap">{baht(sum((r) => r.total))}</td>
                  <td />
                  <td className="text-right whitespace-nowrap text-emerald-700">{baht(sum((r) => r.commission))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-gray-500">
          ยอดโอนเข้า = เงินที่ลูกค้าโอนเข้าบัญชีของเซลล์ในเดือนนี้ (ทั้งค่าสินค้าและค่าขนส่ง ตามวันที่ลูกค้าโอน) · นับเฉพาะรายการรับเงินที่เลือก &quot;บัญชีรับเงิน&quot; ไว้ ·
          % ใช้ค่าปัจจุบันในหน้าพนักงาน
        </p>
      </Card>
    </div>
  );
}
