"use client";

import { useRef, useState } from "react";
import { errorText, sp } from "@/lib/sp/api";
import { word, type AdminReport, type Paged, type ReportStatus } from "@/lib/sp/admin";
import { useToast } from "../overlay";
import { Button, EmptyState, Segmented, VerdictBadge } from "../ui";
import { Await, PageHead, Pager, Time, useGet } from "./kit";

const KIND: Record<AdminReport["kind"], { title: string; yes: string; no: string; effect: string }> = {
  domain: { title: "Tên miền", yes: "Chặn tên miền này", no: "Bỏ qua", effect: "Chặn thì ai kiểm link này cũng thấy cảnh báo." },
  phone: { title: "Số điện thoại", yes: "Xác nhận lừa đảo", no: "Bỏ qua", effect: "Xác nhận thì ai kiểm số này cũng thấy cảnh báo." },
  account: { title: "Số tài khoản", yes: "Xác nhận lừa đảo", no: "Bỏ qua", effect: "Xác nhận thì ai kiểm số này cũng thấy cảnh báo." },
  wrong_verdict: { title: "Kết luận sai", yes: "Đúng là máy sai", no: "Máy không sai", effect: "Chỉ ghi nhận để sửa luật, kết quả đã trả giữ nguyên." },
};
const EMPTY: Record<ReportStatus, string> = { pending: "Không còn phiếu nào chờ", approved: "Chưa duyệt phiếu nào", rejected: "Chưa bỏ qua phiếu nào" };
const MOVED: Record<ReportStatus, string> = { pending: "Đã đưa về chờ duyệt", approved: "Đã duyệt", rejected: "Đã bỏ qua" };

function Report({ report, onMoved }: { report: AdminReport; onMoved: (id: string) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<ReportStatus | null>(null);
  const kind = KIND[report.kind];

  async function move(status: ReportStatus) {
    setBusy(status);
    try {
      await sp.patch(`/admin/reports/${report.id}`, { status });
      toast(MOVED[status]);
      onMoved(report.id);
    } catch (error) {
      toast(`Chưa lưu được. ${errorText(error)}`, "alert");
      setBusy(null);
    }
  }

  return (
    <li className="grid gap-x-8 gap-y-4 border-t border-sp-line py-5 lg:grid-cols-[14rem_minmax(0,1fr)_14rem]">
      <div>
        <h2 className="font-semibold">{kind.title}</h2>
        {/* Không để thành link: đây có thể là trang lừa đảo */}
        {report.domain && <p className="[overflow-wrap:anywhere]">{report.domain}</p>}
        {report.value_hint && <p className="sp-num">số cuối {report.value_hint}</p>}
        <p className="mt-1 text-sp-sm text-sp-mute">
          <Time iso={report.created_at} />
          {report.category && <span className="block">{word(report.category)}</span>}
        </p>
      </div>
      <div className="grid content-start gap-3">
        {report.note && (
          <p>
            <span className="text-sp-mute">Người báo viết: </span>
            {report.note}
          </p>
        )}
        {report.check && (
          <>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-sp-mute">Máy đã nói</span>
              <VerdictBadge level={report.check.level} />
              <span>{report.check.headline}</span>
            </p>
            {report.check.excerpt ? <blockquote className="max-h-56 overflow-y-auto rounded-sp bg-sp-sand p-4 text-sp-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{report.check.excerpt}</blockquote> : <p className="text-sp-sm text-sp-mute">Người này không lưu tin nên không có chữ để xem lại.</p>}
            {report.check.signals.length > 0 && (
              <ul className="list-disc pl-5 text-sp-sm marker:text-sp-mute">
                {report.check.signals.map((signal, index) => (
                  <li key={index}>{signal.text}</li>
                ))}
              </ul>
            )}
          </>
        )}
        {!report.note && !report.check && <p className="text-sp-mute">Người báo không viết gì thêm.</p>}
      </div>
      <div className="grid content-start gap-2 max-lg:justify-items-start">
        {report.status === "pending" ? (
          <>
            <Button size="sm" busy={busy === "approved"} disabled={busy !== null} onClick={() => move("approved")}>
              {kind.yes}
            </Button>
            <Button size="sm" variant="line" busy={busy === "rejected"} disabled={busy !== null} onClick={() => move("rejected")}>
              {kind.no}
            </Button>
            <p className="text-sp-sm text-sp-mute">{kind.effect}</p>
          </>
        ) : (
          <>
            <Button size="sm" variant="line" busy={busy !== null} onClick={() => move("pending")}>
              Đưa về chờ duyệt
            </Button>
            <p className="text-sp-sm text-sp-mute">
              Xử lý lúc <Time iso={report.reviewed_at} />
            </p>
          </>
        )}
      </div>
    </li>
  );
}

export function ReportsScreen() {
  const [view, setView] = useState<{ status: ReportStatus; page: number }>({ status: "pending", page: 1 });
  const state = useGet<Paged<AdminReport>>(`/admin/reports?status=${view.status}&page=${view.page}`);
  const list = useRef<HTMLDivElement>(null);
  const drop = (id: string) => {
    state.update((data) => ({ ...data, total: data.total - 1, items: data.items.filter((row) => row.id !== id) }));
    list.current?.focus(); // nút vừa bấm biến mất cùng phiếu: đưa tiêu điểm về danh sách
  };
  return (
    <>
      <PageHead
        title="Chờ duyệt"
        tools={
          <Segmented
            legend="Trạng thái phiếu"
            value={view.status}
            onChange={(status) => setView({ status, page: 1 })}
            options={[
              { value: "pending", label: "Đang chờ" },
              { value: "approved", label: "Đã duyệt" },
              { value: "rejected", label: "Đã bỏ qua" },
            ]}
          />
        }
      >
        Link, số bị báo và những lần người dùng nói máy kết luận sai. Phiếu cũ nhất đứng đầu.
      </PageHead>
      <div ref={list} tabIndex={-1} className="outline-none">
        <Await state={state}>
          {(data) =>
            data.items.length === 0 ? (
              <EmptyState title={EMPTY[view.status]}>{view.status === "pending" && "Có người báo link, báo số hoặc nói kết luận sai thì phiếu hiện ở đây."}</EmptyState>
            ) : (
              <>
                <ul>
                  {data.items.map((report) => (
                    <Report key={report.id} report={report} onMoved={drop} />
                  ))}
                </ul>
                <Pager data={data} onPage={(page) => setView({ ...view, page })} />
              </>
            )
          }
        </Await>
      </div>
    </>
  );
}
