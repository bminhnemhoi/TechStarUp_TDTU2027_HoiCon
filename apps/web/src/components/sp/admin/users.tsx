"use client";

import { useState, type FormEvent } from "react";
import { errorText, sp } from "@/lib/sp/api";
import { word, type AdminUser, type Paged } from "@/lib/sp/admin";
import { Icon } from "../icons";
import { Sheet, useToast } from "../overlay";
import { Button, Select } from "../ui";
import { PageHead, Rows, Time, useGet } from "./kit";

const choices = (...codes: string[]) => codes.map((value) => ({ value, label: word(value) }));

function EditUser({ user, onSaved, onClose }: { user: AdminUser; onSaved: (user: AdminUser) => void; onClose: () => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState<Record<"plan" | "role" | "status", string>>({ plan: user.plan, role: user.role, status: user.status });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const changes: Partial<typeof draft> = Object.fromEntries(Object.entries(draft).filter(([key, value]) => value !== user[key as keyof typeof draft]));
  const bind = (key: keyof typeof draft) => ({ value: draft[key], onChange: (event: { target: { value: string } }) => setDraft({ ...draft, [key]: event.target.value }) });

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      onSaved(await sp.patch<AdminUser>(`/admin/users/${user.id}`, changes));
      toast("Đã lưu và ghi vào nhật ký");
      onClose();
    } catch (error) {
      setProblem(errorText(error));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-5">
      <p className="text-sp-mute [overflow-wrap:anywhere]">
        {user.display_name}, {user.email}
      </p>
      <Select label="Gói" options={choices("free", "family")} {...bind("plan")} />
      <Select label="Quyền" options={choices("user", "admin")} {...bind("role")} hint={changes.role === "admin" ? "Người này sẽ xem được email và lời nhắn của mọi người trong trang quản trị." : undefined} />
      <Select label="Trạng thái" options={choices("active", "blocked")} {...bind("status")} hint={changes.status === "blocked" ? "Người này bị đăng xuất khỏi mọi máy ngay khi lưu." : undefined} />
      {problem && (
        <p role="alert" className="sp-error">
          <Icon name="alert" size={18} />
          {problem}
        </p>
      )}
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" variant={changes.status === "blocked" ? "danger" : "primary"} busy={busy} busyText="Đang lưu" disabled={Object.keys(changes).length === 0}>
          {changes.status === "blocked" ? "Khóa tài khoản" : "Lưu thay đổi"}
        </Button>
        <Button variant="quiet" onClick={onClose}>
          Thôi
        </Button>
      </div>
    </form>
  );
}

export function UsersScreen() {
  const [query, setQuery] = useState({ q: "", page: 1 });
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const state = useGet<Paged<AdminUser>>(`/admin/users?${new URLSearchParams({ q: query.q, page: String(query.page) })}`);
  const replace = (next: AdminUser) => state.update((data) => ({ ...data, items: data.items.map((row) => (row.id === next.id ? next : row)) }));
  return (
    <>
      <PageHead
        title="Người dùng"
        tools={
          <form
            role="search"
            className="flex w-full gap-2 sm:w-auto"
            onSubmit={(event) => {
              event.preventDefault();
              setQuery({ q: String(new FormData(event.currentTarget).get("q")).trim(), page: 1 });
            }}
          >
            <input name="q" type="search" aria-label="Tìm theo tên hoặc email" placeholder="Tên hoặc email" maxLength={100} className="sp-input min-w-0 flex-1 sm:w-72" />
            <Button type="submit" icon="search">
              Tìm
            </Button>
          </form>
        }
      />
      <Rows
        state={state}
        head={["Tài khoản", "Gói", "Quyền", "Trạng thái", "Đăng nhập gần nhất", "Tạo lúc", "Sửa"]}
        onPage={(page) => setQuery({ ...query, page })}
        emptyTitle={query.q ? `Không có ai khớp “${query.q}”` : "Chưa có tài khoản nào"}
        empty={query.q ? "Thử gõ một phần email hoặc tên hiển thị." : "Có người đăng ký thì tên hiện ở đây."}
      >
        {(user) => (
          <tr key={user.id}>
            <th scope="row" className="[overflow-wrap:anywhere]">
              {user.display_name}
              <span className="block font-normal text-sp-mute">{user.email}</span>
            </th>
            <td data-label="Gói">{word(user.plan)}</td>
            <td data-label="Quyền">{user.role === "admin" ? <strong className="font-semibold">{word(user.role)}</strong> : word(user.role)}</td>
            <td data-label="Trạng thái">
              {user.status === "blocked" ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-sp-danger-text">
                  <Icon name="lock" size={16} />
                  {word(user.status)}
                </span>
              ) : (
                word(user.status)
              )}
            </td>
            <td data-label="Đăng nhập gần nhất">
              <Time iso={user.last_login_at} />
            </td>
            <td data-label="Tạo lúc">
              <Time iso={user.created_at} />
            </td>
            <td>
              <Button size="sm" variant="line" onClick={() => setEditing(user)} aria-label={`Sửa ${user.display_name}`}>
                Sửa
              </Button>
            </td>
          </tr>
        )}
      </Rows>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title="Sửa tài khoản">
        {editing && <EditUser key={editing.id} user={editing} onSaved={replace} onClose={() => setEditing(null)} />}
      </Sheet>
    </>
  );
}
