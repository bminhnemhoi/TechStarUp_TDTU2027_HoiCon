"use client";

import { useState } from "react";
import type { BankPhone } from "@/lib/sp/call-playbook";
import { Icon } from "../icons";

/** Chọn ngân hàng của mình rồi gọi đúng tổng đài của ngân hàng đó. */
export function BankCall({ label, banks }: { label: string; banks: BankPhone[] }) {
  const [phone, setPhone] = useState("");
  return (
    <div className="grid gap-3">
      <label className="grid gap-1.5">
        {label}
        <select className="sp-input text-sp-lead!" value={phone} onChange={(event) => setPhone(event.target.value)}>
          <option value="">Chọn trong danh sách</option>
          {banks.map((bank) => (
            <option key={bank.name} value={bank.phone}>
              {bank.name}
            </option>
          ))}
        </select>
      </label>
      {phone && (
        <a className="sp-btn" data-variant="line" data-size="xl" href={`tel:${phone.replace(/\s/g, "")}`}>
          <Icon name="phone" size={26} />
          <span className="text-balance">Gọi {phone}</span>
        </a>
      )}
    </div>
  );
}
