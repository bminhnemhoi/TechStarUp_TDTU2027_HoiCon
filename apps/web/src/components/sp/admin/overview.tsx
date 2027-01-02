"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { Level } from "@/lib/sp/api";
import { num, type Overview } from "@/lib/sp/admin";
import { LEVEL_ICON } from "../app/levels";
import { Icon } from "../icons";
import { Await, Bar, PageHead, useGet } from "./kit";

// Từ nặng tới nhẹ; "chưa đủ để kết luận" đứng cuối vì không phải một mức. Màu luôn đi kèm biểu tượng và chữ.
const LEVELS: { level: Level; label: string; color: string }[] = [
  { level: "critical", label: "Rất giống lừa đảo", color: "var(--color-sp-danger-text)" },
  { level: "high", label: "Nhiều dấu hiệu lừa đảo", color: "var(--color-sp-high)" },
  { level: "medium", label: "Có điểm đáng ngờ", color: "var(--color-sp-warn)" },
  { level: "low", label: "Khớp địa chỉ chính thức", color: "var(--color-sp-safe)" },
  { level: "unknown", label: "Chưa đủ để kết luận", color: "#75839a" },
];
const percent = (part: number, whole: number) => `${num(whole ? Math.round((part / whole) * 100) : 0)}%`;

function Queue({ href, count, children }: { href: string; count: number; children: ReactNode }) {
  return (
    <Link href={href} className="group flex items-baseline gap-3 border-t-[1.5px] border-sp-deep py-3 sm:block sm:py-4">
      <strong className="min-w-10 text-[2rem] leading-none font-semibold">{num(count)}</strong>
      <span className="underline-offset-4 group-hover:underline sm:mt-1.5 sm:block">{children}</span>
    </Link>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-sp-line py-2.5">
      <dt className="text-sp-mute">{label}</dt>
      <dd className="sp-num text-right font-semibold">{children}</dd>
    </div>
  );
}

function LevelChart({ data }: { data: Overview }) {
  const largest = Math.max(0, ...LEVELS.map(({ level }) => data.checks_week_by_level[level] ?? 0));
  return (
    <table className="mt-4 w-full border-separate border-spacing-y-1 text-left">
      <caption className="sr-only">Số lượt kiểm theo mức kết luận, 7 ngày qua</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">Mức</th>
          <th scope="col">Biểu đồ</th>
          <th scope="col">Số lượt</th>
          <th scope="col">Tỉ lệ</th>
        </tr>
      </thead>
      <tbody>
        {LEVELS.map(({ level, label, color }) => {
          const count = data.checks_week_by_level[level] ?? 0;
          return (
            <tr key={level} className="max-sm:grid max-sm:grid-cols-[1fr_auto_3.5rem] max-sm:pb-2">
              <th scope="row" className="py-1.5 pr-4 font-medium sm:w-60">
                <span className="flex items-center gap-2">
                  <Icon name={LEVEL_ICON[level]} size={18} className="text-sp-mute" />
                  {label}
                </span>
              </th>
              <td className="max-sm:order-last max-sm:col-span-3">
                <Bar share={largest ? count / largest : 0} color={color} />
              </td>
              <td className="sp-num w-16 py-1.5 text-right font-semibold">{num(count)}</td>
              <td className="sp-num w-14 py-1.5 text-right text-sp-mute">{percent(count, data.checks_week)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function OverviewScreen() {
  const state = useGet<Overview>("/admin/overview");
  return (
    <>
      <PageHead title="Tổng quan" />
      <Await state={state}>
        {(data) => (
          <>
            <section aria-label="Việc đang chờ" className="grid sm:grid-cols-3 sm:gap-6">
              <Queue href="/admin/bao-cao" count={data.reports_pending}>
                phiếu chờ duyệt
              </Queue>
              <Queue href="/admin/giu-cho" count={data.orders_reserved}>
                chỗ đang giữ cho gói Gia đình
              </Queue>
              <Queue href="/admin/to-chuc" count={data.leads_new}>
                tổ chức chờ trả lời
              </Queue>
            </section>
            <div className="mt-10 grid gap-10 xl:grid-cols-[1.5fr_1fr] xl:gap-14">
              <section aria-labelledby="muc">
                <h2 id="muc" className="text-sp-h4">
                  {num(data.checks_week)} lượt kiểm trong 7 ngày qua
                </h2>
                {data.checks_week === 0 ? <p className="mt-2 text-sp-mute">Chưa ai kiểm tin nào trong 7 ngày. Có lượt kiểm thì biểu đồ theo mức hiện ở đây.</p> : <LevelChart data={data} />}
              </section>
              <section aria-labelledby="khac">
                <h2 id="khac" className="text-sp-h4">
                  Số khác
                </h2>
                <dl className="mt-2">
                  <Fact label="Lượt kiểm trong 24 giờ">{num(data.checks_day)}</Fact>
                  <Fact label="Lượt có AI đọc, 7 ngày">
                    {num(data.checks_week_with_ai)} ({percent(data.checks_week_with_ai, data.checks_week)})
                  </Fact>
                  <Fact label="Thời gian trả kết quả (p50 / p95)">
                    {num(data.latency_ms.p50)} / {num(data.latency_ms.p95)} ms
                  </Fact>
                  <Fact label="Lần nhờ người thân, 7 ngày">
                    {num(data.alerts_week)} ({num(data.alerts_week_answered)} có trả lời)
                  </Fact>
                  <Fact label="Hồ sơ Giờ vàng, 7 ngày">{num(data.golden_week)}</Fact>
                  <Fact label="Tài khoản">
                    {num(data.users)} ({num(data.users_week)} mới trong tuần)
                  </Fact>
                  <Fact label={data.llm.day ? `Chi phí AI ngày ${data.llm.day.split("-").reverse().join("/")}` : "Chi phí AI"}>{data.llm.day ? `${data.llm.cost_usd.toLocaleString("vi-VN", { maximumFractionDigits: 4 })} USD, ${num(data.llm.calls)} lượt` : "chưa gọi lần nào"}</Fact>
                </dl>
              </section>
            </div>
          </>
        )}
      </Await>
    </>
  );
}
