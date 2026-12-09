import { asc } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { Card } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { TrashIcon } from "@/components/admin/DeleteOrderButton";
import { deleteUser, setCommission, setUserActive, setUserRole } from "./actions";
import { ChangePasswordForm, CreateUserForm } from "./UserForms";
import { BankAccounts } from "./BankAccounts";
import { listBankAccounts } from "@/lib/commission";

export default async function UsersPage() {
  const me = await requireAdmin();
  const list = await db.select().from(users).orderBy(asc(users.createdAt));
  const accounts = await listBankAccounts();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">พนักงาน</h1>
      <Card title="เพิ่มพนักงาน">
        <CreateUserForm />
        <p className="mt-3 text-xs text-gray-500">
          พนักงาน = จัดการออเดอร์และตู้ได้ · แอดมิน = ทำได้ทุกอย่าง รวมถึงเพิ่ม/ปิดบัญชีพนักงาน
        </p>
      </Card>
      <Card title={`รายชื่อพนักงาน (${list.length})`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-gray-500">
              <tr>
                <th className="py-2 pr-4">ชื่อ</th>
                <th className="py-2 pr-4">ชื่อผู้ใช้</th>
                <th className="py-2 pr-4">สิทธิ์</th>
                <th className="py-2 pr-4">สถานะ</th>
                <th className="py-2 pr-4 whitespace-nowrap">Commission (% ของยอดโอนเข้า)</th>
                <th className="py-2 pr-4">เปลี่ยนรหัสผ่าน</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id} className="border-t border-gray-100">
                  <td className="py-2 pr-4 font-medium">{u.name}{u.id === me.id && " (คุณ)"}</td>
                  <td className="py-2 pr-4">{u.username}</td>
                  <td className="py-2 pr-4">
                    {u.role === "admin" ? (
                      <span className="rounded-full bg-accent-400/25 px-2 py-0.5 text-xs font-medium text-brand-800">แอดมิน</span>
                    ) : (
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">พนักงาน</span>
                    )}
                  </td>
                  <td className="py-2 pr-4">
                    {u.active ? <span className="text-emerald-700">ใช้งาน</span> : <span className="text-gray-400">ปิดใช้งาน</span>}
                  </td>
                  <td className="py-2 pr-4">
                    {/* เว้นว่าง / 0 = ไม่ใช่เซลล์ */}
                    <form action={setCommission} className="flex items-center gap-1.5">
                      <input type="hidden" name="id" value={u.id} />
                      <input
                        name="pct"
                        type="number"
                        step="0.01"
                        min={0}
                        max={100}
                        defaultValue={u.commissionPct ?? ""}
                        placeholder="ไม่ใช่เซลล์"
                        aria-label={`Commission % ของ ${u.name}`}
                        className="input w-28 py-1 text-sm"
                      />
                      <span className="text-sm text-gray-500">%</span>
                      <button className="rounded border border-gray-300 px-2 py-1 text-sm hover:bg-gray-50">บันทึก</button>
                    </form>
                  </td>
                  <td className="py-2 pr-4"><ChangePasswordForm id={u.id} /></td>
                  <td className="py-2 text-right whitespace-nowrap">
                    {u.id !== me.id && (
                      <span className="inline-flex items-center gap-3">
                        <form action={setUserRole}>
                          <input type="hidden" name="id" value={u.id} />
                          <input type="hidden" name="role" value={u.role === "admin" ? "staff" : "admin"} />
                          <button className="text-sm text-gray-600 hover:underline">
                            {u.role === "admin" ? "เปลี่ยนเป็นพนักงาน" : "ตั้งเป็นแอดมิน"}
                          </button>
                        </form>
                        <form action={setUserActive}>
                          <input type="hidden" name="id" value={u.id} />
                          <input type="hidden" name="active" value={u.active ? "0" : "1"} />
                          <button className="text-sm text-brand-600 hover:underline">{u.active ? "ปิดใช้งาน" : "เปิดใช้งาน"}</button>
                        </form>
                        <form action={deleteUser}>
                          <input type="hidden" name="id" value={u.id} />
                          <ConfirmButton
                            message={`ลบบัญชี ${u.name} (${u.username}) ถาวร? เข้าสู่ระบบด้วยบัญชีนี้ไม่ได้อีก`}
                            className="-my-1 rounded-lg p-1 text-gray-400 hover:bg-brand-50 hover:text-brand-600"
                          >
                            <span className="sr-only">ลบ {u.name}</span>
                            <TrashIcon className="h-5 w-5" />
                          </ConfirmButton>
                        </form>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {/* บัญชีที่ใช้รับเงินลูกค้า — ผูกกับเซลล์ = ยอดที่โอนเข้าบัญชีนี้นับ commission ให้เซลล์คนนั้น */}
      <Card title={`บัญชีรับเงิน (${accounts.length})`}>
        <BankAccounts accounts={accounts} people={list.filter((u) => u.active).map((u) => ({ id: u.id, name: u.name }))} />
        <p className="mt-3 text-xs text-gray-500">
          ตอนบันทึก &quot;รับเงินจากลูกค้า&quot; ในหน้าออเดอร์ ให้เลือกบัญชีที่ลูกค้าโอนเข้า — ยอดที่เข้าบัญชีของเซลล์ × % commission ของเซลล์คนนั้น = commission (ดูที่เมนู Commission)
        </p>
      </Card>
    </div>
  );
}
