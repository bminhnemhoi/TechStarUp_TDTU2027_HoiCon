"use client";

import { useState } from "react";
import type { OrderStatus } from "@/lib/sp/api";
import { num, word, type AdminOrder, type Paged } from "@/lib/sp/admin";
import { Segmented } from "../ui";
import { PageHead, Rows, StatusSelect, Time, useGet } from "./kit";

type Filter = "all" | "reserved" | "cancelled";

export function OrdersScreen() {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<Filter>("all");
  const state = useGet<Paged<AdminOrder>>(`/admin/orders?page=${page}`);
  const replace = (next: AdminOrder) => state.update((data) => ({ ...data, items: data.items.map((row) => (row.id === next.id ? next : row)) }));
  return (
    <>
      <PageHead
        title="Giữ chỗ"
        tools={
          <Segmented<Filter>
            legend="Lọc theo trạng thái"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "Tất cả" },
              { value: "reserved", label: "Đang giữ" },
              { value: "cancelled", label: "Đã hủy" },
            ]}
          />
        }
      >
        Chưa thu tiền, nên ở đây chỉ có giữ chỗ hoặc hủy.
      </PageHead>
      <Rows
        state={state}
        head={["Mã", "Người đặt", "Gói", "Giá lúc đặt", "Đặt lúc", "Trạng thái"]}
        onPage={setPage}
        show={(order) => filter === "all" || order.status === filter}
        emptyTitle={filter === "all" ? "Chưa ai giữ chỗ" : "Không có chỗ nào ở trạng thái này"}
        empty={filter === "all" && "Có người bấm giữ chỗ ở trang Giá thì hiện ở đây."}
      >
        {(order) => (
          <tr key={order.id}>
            <th scope="row" className="sp-num">
              {order.ref_code}
            </th>
            <td data-label="Người đặt" className="[overflow-wrap:anywhere]">
              {order.display_name ?? "đã xóa tài khoản"}
              {order.email && (
                <a href={`mailto:${order.email}`} className="block text-sp-mute underline-offset-4 hover:underline">
                  {order.email}
                </a>
              )}
            </td>
            <td data-label="Gói">
              {word(order.plan)}, {order.period === "year" ? "theo năm" : "theo tháng"}
            </td>
            <td data-label="Giá lúc đặt" className="sp-num">
              {num(order.price_vnd)} đ
            </td>
            <td data-label="Đặt lúc">
              <Time iso={order.created_at} />
            </td>
            <td>
              {/* Trạng thái trả tiền chỉ hiện nếu đơn đã ở đó: chưa có pháp nhân thu tiền thì không cho đặt tay. */}
              <StatusSelect<OrderStatus, AdminOrder>
                path={`/admin/orders/${order.id}`}
                label={`Trạng thái đơn ${order.ref_code}`}
                value={order.status}
                options={[...new Set<OrderStatus>(["reserved", "cancelled", order.status])].map((value) => ({ value, label: word(value) }))}
                onSaved={replace}
              />
            </td>
          </tr>
        )}
      </Rows>
    </>
  );
}
