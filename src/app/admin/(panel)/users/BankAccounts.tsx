"use client";

import { useActionState, useState } from "react";
import type { BankAccount } from "@/db/schema";
import { formatAccountNo, thaiBanks } from "@/lib/banks";
import { saveBankAccount, setBankAccountActive } from "./actions";

type Person = { id: number; name: string };

// ฟอร์มเพิ่ม / แก้ไขบัญชีรับเงิน (row = แก้ไข)
function AccountForm({ row, people, onDone }: { row: BankAccount | null; people: Person[]; onDone?: () => void }) {
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof saveBankAccount>>, fd: FormData) => {
    const res = await saveBankAccount(prev, fd);
    if (res?.ok && row) onDone?.();
    return res;
  }, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
      {row && <input type="hidden" name="id" value={row.id} />}
      <label className="block">
        <span className="mb-1 block text-sm text-gray-600">ธนาคาร *</span>
        <select name="bank" required defaultValue={row?.bank ?? ""} className="input">
          <option value="" disabled>— เลือกธนาคาร —</option>
          {thaiBanks.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-gray-600">เลขบัญชี *</span>
        <input
          name="accountNo"
          required
          inputMode="numeric"
          defaultValue={row?.accountNo ?? ""}
          placeholder="เช่น 123-4-56789-0"
          // ออกจากช่องแล้วจัดรูปแบบให้มีขีดทันที (บันทึกก็จัดให้อีกรอบ)
          onBlur={(e) => { e.currentTarget.value = formatAccountNo(e.currentTarget.value); }}
          className="input"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-gray-600">ชื่อบัญชี</span>
        <input name="accountName" defaultValue={row?.accountName ?? ""} className="input" />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-gray-600">เซลล์เจ้าของบัญชี (ได้ commission)</span>
        <select name="salesUserId" defaultValue={row?.salesUserId ?? ""} className="input">
          <option value="">— บัญชีบริษัท (ไม่มีเซลล์) —</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <div className="flex items-center gap-3">
        <button disabled={pending} className="btn-primary">{pending ? "กำลังบันทึก..." : row ? "บันทึก" : "+ เพิ่มบัญชี"}</button>
        {row && <button type="button" onClick={onDone} className="text-sm text-gray-500 hover:underline">ยกเลิก</button>}
      </div>
      {state?.error && <p className="text-sm text-brand-600 lg:col-span-5">{state.error}</p>}
      {state?.ok && !row && <p className="text-sm text-emerald-700 lg:col-span-5">{state.ok}</p>}
    </form>
  );
}

export function BankAccounts({ accounts, people }: { accounts: BankAccount[]; people: Person[] }) {
  const [editing, setEditing] = useState<number | null>(null);
  const nameOf = (id: number | null) => people.find((p) => p.id === id)?.name;
  return (
    <div className="space-y-4">
      <AccountForm row={null} people={people} />
      {accounts.length > 0 && (
        <ul className="divide-y divide-gray-100 border-t border-gray-100">
          {accounts.map((a) =>
            editing === a.id ? (
              <li key={a.id} className="py-3"><AccountForm row={a} people={people} onDone={() => setEditing(null)} /></li>
            ) : (
              <li key={a.id} className={`flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm ${a.active ? "" : "opacity-50"}`}>
                <span className="min-w-0 flex-1">
                  <b>{a.bank}</b> · <span className="font-mono">{formatAccountNo(a.accountNo)}</span>
                  {a.accountName && <span className="text-gray-500"> · {a.accountName}</span>}
                </span>
                <span className={nameOf(a.salesUserId) ? "font-medium text-emerald-700" : "text-gray-500"}>
                  {nameOf(a.salesUserId) ? `เซลล์: ${nameOf(a.salesUserId)}` : "บัญชีบริษัท"}
                </span>
                {!a.active && <span className="text-xs text-gray-500">(ปิดใช้งาน)</span>}
                <span className="flex gap-3">
                  <button type="button" onClick={() => setEditing(a.id)} className="text-brand-600 hover:underline">แก้ไข</button>
                  <form action={setBankAccountActive}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="active" value={a.active ? "0" : "1"} />
                    <button className="text-gray-500 hover:underline">{a.active ? "ปิดใช้งาน" : "เปิดใช้งาน"}</button>
                  </form>
                </span>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
