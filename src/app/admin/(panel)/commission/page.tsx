import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { Card, ShippingOnlyBadge } from "@/components/admin/ui";
import { balanceOf, customerPaidRateOf, formatMoney, orderBalance, orderProfit, shippingPaidOf, shopPaidRateOf } from "@/lib/money";
import { formatThaiDateTime } from "@/lib/datetime";
import { orderShippingOf } from "@/lib/shipping";
import { listSalesUsers, salesUserIdOf } from "@/lib/commission";

// Commission เซลล์ (เฉพาะแอดมิน)
// - เซลล์ของออเดอร์ = ที่ตั้งในออเดอร์ หรือเซลล์ของลูกค้า
// - นับเมื่อลูกค้าชำระครบ (ค่าสินค้า + ค่าขนส่ง) → เข้าเดือนของวันที่ลูกค้าโอนครั้งสุดท้าย (เวลาไทย)
// - commission = กำไร (ค่าสินค้า + ค่าขนส่ง แบบเดียวกับหน้า Dashboard) × % ของเซลล์ · ขาดทุน = 0
// - % ใช้ค่าปัจจุบันในหน้าพนักงาน (เปลี่ยน % แล้วเดือนเก่าคิดใหม่ตาม)

const monthKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }).slice(0, 7); // YYYY-MM
const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("th-TH", { month: "long", year: "numeric", timeZone: "Asia/Bangkok" });
};
const r2 = (n: number) => Math.round(n * 100) / 100;
const baht = (n: number) => formatMoney(r2(n), "THB");

export default async function CommissionPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const sales = await listSalesUsers();
  const salesById = new Map(sales.map((u) => [u.id, u]));
  const all = await db.query.orders.findMany({
    with: {
      payments: { columns: { appliedAmount: true, amount: true, currency: true, direction: true, purpose: true, paidAt: true } },
      items: { columns: { cbm: true }, with: { container: { columns: { costPerCbm: true } } } },
      customer: { columns: { salesUserId: true } },
    },
    orderBy: desc(orders.createdAt),
  });

  // ออเดอร์ที่มีเซลล์ → สถานะชำระ + กำไร
  const rows = all
    .map((o) => ({ o, salesId: salesUserIdOf(o) }))
    .filter((r): r is { o: (typeof all)[number]; salesId: number } => r.salesId != null && salesById.has(r.salesId))
    .map(({ o, salesId }) => {
      const ship = orderShippingOf(o.items, o.shippingRate, o);
      // ชำระครบ: ฝากส่ง = ยอดค้าง ≤ 0 · สั่งซื้อ = ค่าสินค้าค้าง ≤ 0 และรู้ค่าขนส่งแล้ว และค่าขนส่งค้าง ≤ 0
      const goodsBal = orderBalance(o, o.payments);
      const shipBal = o.shippingOnly ? 0 : ship.sell == null ? null : balanceOf(ship.sell, shippingPaidOf(o.payments) ?? 0);
      const paid = goodsBal != null && goodsBal <= 0 && shipBal != null && shipBal <= 0;
      // วันที่ชำระครบ = วันที่ลูกค้าโอนครั้งล่าสุด (ออเดอร์เก่าที่ไม่มีรายการโอน ใช้วันแก้ไขล่าสุด)
      const inDates = o.payments.filter((p) => p.direction !== "out").map((p) => p.paidAt.getTime());
      const paidAt = paid ? new Date(inDates.length ? Math.max(...inDates) : o.updatedAt.getTime()) : null;
      const goods = o.shippingOnly
        ? null
        : orderProfit({ ...o, costRate: o.costRate ?? shopPaidRateOf(o.payments), orderRate: o.orderRate ?? customerPaidRateOf(o.payments) });
      const goodsProfit = goods?.profit ?? null;
      // กำไรรวม: ต้องรู้ทั้งกำไรค่าสินค้า (ออเดอร์สั่งซื้อ) และกำไรค่าขนส่ง
      const missing = !o.shippingOnly && goodsProfit == null ? goods?.missing ?? "ยังคิดกำไรค่าสินค้าไม่ได้" : ship.profit == null ? "ตู้ยังไม่ใส่ต้นทุน/คิว" : null;
      const profit = missing ? null : r2((goodsProfit ?? 0) + (ship.profit ?? 0));
      const pct = salesById.get(salesId)!.commissionPct ?? 0;
      const commission = profit == null ? null : r2(Math.max(0, profit) * pct / 100);
      return { o, salesId, paid, paidAt, goodsProfit, shipProfit: ship.profit, profit, missing, commission };
    });

  const paidRows = rows.filter((r) => r.paidAt);
  const months = [...new Set([monthKey(new Date()), ...paidRows.map((r) => monthKey(r.paidAt!))])].sort().reverse();
  const month = sp.m && months.includes(sp.m) ? sp.m : months[0];
  const inMonth = paidRows.filter((r) => monthKey(r.paidAt!) === month).sort((a, b) => a.paidAt!.getTime() - b.paidAt!.getTime());

  const perSales = sales.map((u) => {
    const mine = inMonth.filter((r) => r.salesId === u.id);
    const counted = mine.filter((r) => r.commission != null);
    return {
      u,
      count: mine.length,
      profit: counted.reduce((s, r) => s + r.profit!, 0),
      commission: counted.reduce((s, r) => s + r.commission!, 0),
      missing: mine.length - counted.length,
      waiting: rows.filter((r) => r.salesId === u.id && !r.paid).length,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Commission เซลล์</h1>
        <form className="flex items-center gap-2 text-sm">
          <label htmlFor="m" className="text-gray-600">เดือนที่ลูกค้าชำระครบ</label>
          <select id="m" name="m" defaultValue={month} className="input w-48 py-1.5">
            {months.map((k) => <option key={k} value={k}>{monthLabel(k)}</option>)}
          </select>
          <button className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 hover:bg-gray-100">ดู</button>
        </form>
      </div>

      {sales.length === 0 ? (
        <Card>
          <p className="text-sm text-gray-600">
            ยังไม่มีเซลล์ — ไปที่ <Link href="/admin/users" className="text-brand-600 hover:underline">พนักงาน</Link> แล้วใส่ % commission ให้พนักงานที่เป็นเซลล์
            จากนั้นเลือก &quot;เซลล์ที่ดูแล&quot; ในข้อมูลลูกค้า
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {perSales.map((s) => (
            <div key={s.u.id} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
              <p className="text-sm font-semibold text-gray-800">
                {s.u.name} <span className="font-normal text-gray-500">· {s.u.commissionPct}% ของกำไร</span>
                {!s.u.active && <span className="ml-1 text-xs text-gray-400">(ปิดใช้งาน)</span>}
              </p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">{baht(s.commission)}</p>
              <p className="mt-0.5 text-xs text-gray-500">
                {s.count} ออเดอร์ชำระครบ · กำไร {baht(s.profit)}
              </p>
              {s.missing > 0 && <p className="mt-0.5 text-xs text-amber-700">อีก {s.missing} ออเดอร์ยังคิดกำไรไม่ได้ (ไม่นับ)</p>}
              {s.waiting > 0 && <p className="mt-0.5 text-xs text-gray-500">รอลูกค้าชำระครบอีก {s.waiting} ออเดอร์</p>}
            </div>
          ))}
        </div>
      )}

      <Card title={`ออเดอร์ที่ชำระครบ · ${monthLabel(month)}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-gray-500">
              <tr className="[&>th]:py-2 [&>th]:pr-4 [&>th]:whitespace-nowrap">
                <th>เลขออเดอร์</th>
                <th>ลูกค้า</th>
                <th>เซลล์</th>
                <th>ชำระครบเมื่อ</th>
                <th className="text-right">กำไรสินค้า</th>
                <th className="text-right">กำไรขนส่ง</th>
                <th className="text-right">กำไรรวม</th>
                <th className="text-right">Commission</th>
              </tr>
            </thead>
            <tbody>
              {inMonth.map((r) => (
                <tr key={r.o.id} className="border-t border-gray-100 align-top [&>td]:py-2 [&>td]:pr-4">
                  <td className="whitespace-nowrap">
                    <Link href={`/admin/orders/${r.o.id}`} className="font-semibold text-brand-600 hover:underline">{r.o.code}</Link>
                    {r.o.shippingOnly && <span className="ml-1.5"><ShippingOnlyBadge /></span>}
                  </td>
                  <td>{r.o.customerName}</td>
                  <td className="whitespace-nowrap">{salesById.get(r.salesId)!.name}</td>
                  <td className="whitespace-nowrap text-gray-600">{formatThaiDateTime(r.paidAt!)}</td>
                  <td className="text-right whitespace-nowrap">{r.goodsProfit == null ? <span className="text-gray-400">-</span> : baht(r.goodsProfit)}</td>
                  <td className="text-right whitespace-nowrap">{r.shipProfit == null ? <span className="text-gray-400">-</span> : baht(r.shipProfit)}</td>
                  <td className="text-right whitespace-nowrap">
                    {r.profit != null ? <b className={r.profit < 0 ? "text-brand-700" : "text-emerald-700"}>{baht(r.profit)}</b> : <span className="text-xs text-amber-700">{r.missing}</span>}
                  </td>
                  <td className="text-right font-semibold whitespace-nowrap">{r.commission == null ? <span className="text-gray-400">-</span> : baht(r.commission)}</td>
                </tr>
              ))}
              {inMonth.length === 0 && (
                <tr><td colSpan={8} className="py-6 text-center text-gray-400">ยังไม่มีออเดอร์ของเซลล์ที่ชำระครบในเดือนนี้</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          นับเมื่อลูกค้าชำระครบทั้งค่าสินค้าและค่าขนส่ง · กำไรคิดแบบเดียวกับหน้า Dashboard · ออเดอร์ขาดทุนได้ commission 0 · % ใช้ค่าปัจจุบันในหน้าพนักงาน
        </p>
      </Card>
    </div>
  );
}
