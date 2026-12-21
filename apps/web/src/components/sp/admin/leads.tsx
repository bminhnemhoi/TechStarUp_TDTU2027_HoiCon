"use client";

import { useState } from "react";
import { word, type AdminLead, type LeadStatus, type Paged } from "@/lib/sp/admin";
import { SEGMENTS } from "../lead-form";
import { Segmented } from "../ui";
import { PageHead, Rows, StatusSelect, Time, useGet } from "./kit";

type Filter = "all" | LeadStatus;
const STATUSES: LeadStatus[] = ["new", "contacted", "closed"];

export function LeadsScreen() {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<Filter>("all");
  const state = useGet<Paged<AdminLead>>(`/admin/leads?page=${page}`);
  const replace = (next: AdminLead) => state.update((data) => ({ ...data, items: data.items.map((row) => (row.id === next.id ? next : row)) }));
  return (
    <>
      <PageHead
        title="Tổ chức"
        tools={
          <Segmented<Filter>
            legend="Lọc theo trạng thái"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "Tất cả" },
              { value: "new", label: "Mới" },
              { value: "contacted", label: "Đã liên hệ" },
              { value: "closed", label: "Đã xong" },
            ]}
          />
        }
      >
        Lời nhắn từ trang dành cho trường học và doanh nghiệp, gồm cả yêu cầu về dữ liệu cá nhân.
      </PageHead>
      <Rows
        state={state}
        head={["Tổ chức", "Người liên hệ", "Lời nhắn", "Gửi lúc", "Trạng thái"]}
        onPage={setPage}
        show={(lead) => filter === "all" || lead.status === filter}
        emptyTitle={filter === "all" ? "Chưa có lời nhắn nào" : "Không có lời nhắn ở trạng thái này"}
        empty={filter === "all" && "Có tổ chức để lại lời nhắn thì hiện ở đây."}
      >
        {(lead) => (
          <tr key={lead.id}>
            <th scope="row" className="[overflow-wrap:anywhere] md:w-52">
              {lead.org}
              <span className="block font-normal text-sp-mute">{SEGMENTS.find((item) => item.value === lead.segment)?.label ?? lead.segment}</span>
            </th>
            <td data-label="Liên hệ" className="[overflow-wrap:anywhere]">
              {lead.contact_name}
              <a href={`mailto:${lead.email}`} className="block text-sp-mute underline-offset-4 hover:underline">
                {lead.email}
              </a>
            </td>
            <td className="whitespace-pre-wrap [overflow-wrap:anywhere] md:max-w-md">{lead.message}</td>
            <td data-label="Gửi lúc">
              <Time iso={lead.created_at} />
            </td>
            <td>
              <StatusSelect<LeadStatus, AdminLead> path={`/admin/leads/${lead.id}`} label={`Trạng thái lời nhắn của ${lead.org}`} value={lead.status} options={STATUSES.map((value) => ({ value, label: word(value) }))} onSaved={replace} />
            </td>
          </tr>
        )}
      </Rows>
    </>
  );
}
