"use client";

import { useState } from "react";
import { auditChange, word, type AuditRow, type Paged } from "@/lib/sp/admin";
import { PageHead, Rows, Time, useGet } from "./kit";

/** Chỉ hiện đoạn cuối: đầu UUIDv7 là giờ tạo nên nhiều mã trùng nhau. Mã đầy đủ nằm trong title. */
function Id({ value }: { value: string }) {
  return (
    <code title={value} className="text-sp-sm">
      {value.replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{4}([0-9a-f]{8})$/i, "…$2")}
    </code>
  );
}

export function AuditScreen() {
  const [page, setPage] = useState(1);
  const state = useGet<Paged<AuditRow>>(`/admin/audit?page=${page}`);
  return (
    <>
      <PageHead title="Nhật ký">Mọi thay đổi trong trang quản trị, và mỗi lần có người tự xóa tài khoản. Không sửa hay xóa được từ đây.</PageHead>
      <Rows state={state} head={["Lúc", "Việc", "Đối tượng", "Thay đổi", "Người làm"]} onPage={setPage} emptyTitle="Chưa có thao tác nào" empty="Duyệt phiếu, đổi đơn hay sửa tài khoản thì được ghi ở đây.">
        {(row) => (
          <tr key={row.id}>
            <td>
              <Time iso={row.created_at} />
            </td>
            <th scope="row">{word(row.action)}</th>
            <td data-label="Đối tượng">
              <Id value={row.target} />
            </td>
            <td data-label="Thay đổi" className="[overflow-wrap:anywhere] max-md:empty:hidden">
              {auditChange(row.detail)}
            </td>
            <td data-label="Người làm">{!row.actor_id ? "máy chủ" : row.target === `user:${row.actor_id}` ? "chính họ" : <Id value={row.actor_id} />}</td>
          </tr>
        )}
      </Rows>
    </>
  );
}
