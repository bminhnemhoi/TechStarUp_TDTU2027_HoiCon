"use client";

import { useState } from "react";
import { errorText, isUnauthorized, sp, type Order } from "@/lib/sp/api";
import { Icon } from "./icons";
import { Button, ButtonLink, Segmented } from "./ui";

// Giá và quyền lợi khớp backend/src/hoicon/safepause/services/plans.py (theo thuyết minh đã nộp). Đổi thì đổi cả hai.
const FAMILY = ["Mọi thứ trong phần miễn phí", "300 lượt trợ lý AI đọc tin mỗi ngày, thay vì 60", "Vòng tin cậy tới 8 người", "Diễn tập với AI không giới hạn"];
const PRICE = { month: { amount: "49.000 đ", per: "mỗi tháng" }, year: { amount: "490.000 đ", per: "mỗi năm, rẻ hơn hai tháng" } };

export function FamilyPlan() {
  const [period, setPeriod] = useState<Order["period"]>("year");
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [problem, setProblem] = useState<"login" | string | null>(null);

  async function reserve() {
    setBusy(true);
    setProblem(null);
    try {
      setOrder(await sp.post<Order>("/orders", { plan: "family", period }));
    } catch (error) {
      setProblem(isUnauthorized(error) ? "login" : errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h2 className="text-sp-h4">Gia đình</h2>
      <p className="mt-3">
        <span className="sp-num font-serif text-[clamp(2.75rem,1.9rem+3.6vw,5rem)] leading-none font-semibold">{PRICE[period].amount}</span>
        <span className="mt-2 block">{PRICE[period].per}</span>
      </p>
      <div className="mt-5">
        <Segmented
          legend="Trả theo"
          value={period}
          onChange={setPeriod}
          options={[
            { value: "year", label: "Theo năm" },
            { value: "month", label: "Theo tháng" },
          ]}
        />
      </div>
      <ul className="mt-7 grid gap-2.5">
        {FAMILY.map((item) => (
          <li key={item} className="grid grid-cols-[1.5rem_1fr] gap-2.5">
            <Icon name="check" className="mt-0.5 text-sp-safe" />
            {item}
          </li>
        ))}
      </ul>
      <div className="mt-8 grid gap-4" aria-live="polite">
        {order ? (
          <div className="rounded-sp bg-sp-sheet p-5">
            <p className="text-sp-lead font-semibold">Đã giữ chỗ cho bạn.</p>
            <p className="mt-1">
              Mã giữ chỗ <strong className="sp-num">{order.ref}</strong>. Bạn chưa phải trả gì. Khi gói mở, chúng tôi báo qua email và hỏi lại trước khi thu tiền.
            </p>
          </div>
        ) : (
          <>
            <Button variant="stop" size="lg" busy={busy} busyText="Đang giữ chỗ" onClick={reserve} className="w-fit">
              Giữ chỗ, chưa trả tiền
            </Button>
            {problem === "login" ? (
              <div className="rounded-sp bg-sp-sheet p-5">
                <p className="font-semibold">Giữ chỗ cần một tài khoản, để lúc gói mở còn biết báo cho ai.</p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <ButtonLink href="/dang-ky?tiep=/gia" size="sm">
                    Tạo tài khoản
                  </ButtonLink>
                  <ButtonLink href="/dang-nhap?tiep=/gia" size="sm" variant="line">
                    Đăng nhập
                  </ButtonLink>
                </div>
              </div>
            ) : (
              problem && <p className="font-semibold text-sp-danger-text">{problem}</p>
            )}
          </>
        )}
      </div>
    </>
  );
}
