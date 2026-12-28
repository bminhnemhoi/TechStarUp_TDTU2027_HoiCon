"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { errorText, sp } from "@/lib/sp/api";
import { num, when, type Paged } from "@/lib/sp/admin";
import { useToast } from "../overlay";
import { Button, EmptyState, ErrorState, Skeleton } from "../ui";

/** Tải một đường dẫn. Đổi `path` thì tải lại; dữ liệu cũ vẫn giữ trên màn (mờ đi) tới khi có dữ liệu mới. */
export function useGet<T>(path: string) {
  const [state, setState] = useState<{ key: string; data?: T; error?: unknown }>({ key: "" });
  const [turn, setTurn] = useState(0);
  const key = `${path}#${turn}`;
  useEffect(() => {
    const abort = new AbortController();
    sp.get<T>(path, abort.signal).then(
      (data) => setState({ key, data }),
      (error: unknown) => {
        if (!abort.signal.aborted) setState({ key, error });
      },
    );
    return () => abort.abort();
  }, [path, key]);
  const reload = useCallback(() => setTurn((n) => n + 1), []);
  const update = useCallback((change: (data: T) => T) => setState((s) => (s.data === undefined ? s : { ...s, data: change(s.data) })), []);
  return { data: state.data, error: state.key === key ? state.error : undefined, loading: state.key !== key, reload, update };
}

export function PageHead({ title, children, tools }: { title: string; children?: ReactNode; tools?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div>
        <h1 className="font-serif text-sp-h3 lg:text-[2rem] lg:leading-tight">{title}</h1>
        {children && <p className="mt-1.5 max-w-2xl text-sp-mute">{children}</p>}
      </div>
      {tools}
    </header>
  );
}

export function Time({ iso, none = "chưa" }: { iso: string | null; none?: string }) {
  return iso ? (
    <time dateTime={iso} className="sp-num whitespace-nowrap">
      {when(iso)}
    </time>
  ) : (
    <span className="text-sp-mute">{none}</span>
  );
}

type Loaded<T> = { data: T | undefined; error: unknown; loading: boolean; reload: () => void };

/** Ba trạng thái chung của mọi màn: đang tải, lỗi (thử lại được), có dữ liệu. */
export function Await<T>({ state, children }: { state: Loaded<T>; children: (data: T) => ReactNode }) {
  if (state.error) return <ErrorState error={state.error} onRetry={state.reload} />;
  if (state.data === undefined)
    return (
      <div role="status" aria-label="Đang tải">
        <Skeleton lines={7} className="h-9" />
      </div>
    );
  return (
    <div aria-busy={state.loading} className="transition-opacity aria-busy:opacity-50">
      {children(state.data)}
    </div>
  );
}

export function Pager<T>({ data, onPage }: { data: Paged<T>; onPage: (page: number) => void }) {
  const pages = Math.ceil(data.total / data.page_size);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Trang" className="mt-5 flex items-center gap-3">
      <Button size="sm" variant="line" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>
        Trang trước
      </Button>
      <span className="sp-num">
        {num(data.page)} / {num(pages)}
      </span>
      <Button size="sm" variant="line" disabled={data.page >= pages} onClick={() => onPage(data.page + 1)}>
        Trang sau
      </Button>
    </nav>
  );
}

type RowsProps<T> = {
  state: Loaded<Paged<T>>;
  head: string[];
  onPage: (page: number) => void;
  /** Lọc trong trang đang xem: máy chủ chưa lọc theo trạng thái ở các bảng này. */
  show?: (row: T) => boolean;
  emptyTitle: string;
  empty: ReactNode;
  children: (row: T) => ReactNode;
};

export function Rows<T>({ state, head, onPage, show, emptyTitle, empty, children }: RowsProps<T>) {
  return (
    <Await state={state}>
      {(data) => {
        const rows = show ? data.items.filter(show) : data.items;
        return (
          <>
            {rows.length === 0 ? (
              <EmptyState title={emptyTitle}>{empty}</EmptyState>
            ) : (
              <table className="sp-table" data-dense>
                <thead>
                  <tr>
                    {head.map((label) => (
                      <th key={label} scope="col">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>{rows.map(children)}</tbody>
              </table>
            )}
            {show && data.total > data.page_size && <p className="mt-4 text-sp-sm text-sp-mute">Bộ lọc chỉ áp dụng cho trang đang xem.</p>}
            <Pager data={data} onPage={onPage} />
          </>
        );
      }}
    </Await>
  );
}

type StatusSelectProps<S extends string, T> = { path: string; label: string; value: S; options: { value: S; label: string }[]; onSaved: (row: T) => void };

/** Ô chọn trạng thái ngay trong dòng: lưu liền, hỏng thì trả về giá trị cũ và nói lý do. */
export function StatusSelect<S extends string, T>({ path, label, value, options, onSaved }: StatusSelectProps<S, T>) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function change(status: string) {
    setBusy(true);
    try {
      onSaved(await sp.patch<T>(path, { status }));
      toast("Đã lưu");
    } catch (error) {
      toast(`Chưa lưu được. ${errorText(error)}`, "alert");
    } finally {
      setBusy(false);
    }
  }
  return (
    <select aria-label={label} value={value} disabled={busy} onChange={(event) => void change(event.target.value)} className="sp-input sp-select-sm">
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/** Một thanh ngang: gốc vuông, đầu bo 4px. Con số luôn đứng cạnh thanh nên thanh chỉ là hình, trình đọc màn hình bỏ qua. */
export function Bar({ share, color }: { share: number; color: string }) {
  return (
    <svg aria-hidden="true" width="100%" height="16" className="block overflow-hidden">
      <line x1="0.5" x2="0.5" y1="0" y2="16" stroke="var(--color-sp-edge)" />
      {share > 0 && <rect x="-4" height="16" rx="4" fill={color} style={{ width: `calc(${Math.max(share * 100, 0.6)}% + 4px)` }} />}
    </svg>
  );
}
