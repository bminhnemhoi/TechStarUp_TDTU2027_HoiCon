"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { errorText, sp, type CheckResult } from "@/lib/sp/api";
import { Icon } from "../icons";
import { Sheet, useToast } from "../overlay";
import { Button, ButtonLink, EmptyState, ErrorState, Skeleton, VerdictBadge } from "../ui";
import { when } from "./circle-screen";
import { useSession } from "./session";
import { SignInPrompt } from "./sign-in-prompt";

type Item = CheckResult & { id: string; excerpt: string | null; created_at: string };
type Page = { items: Item[]; next_before: string | null };

export function HistoryScreen() {
  const { status, me } = useSession();
  return (
    <div className="grid gap-5">
      <h1 className="font-serif text-sp-h2">Lịch sử</h1>
      {status === "loading" && <Skeleton lines={6} />}
      {(status === "guest" || status === "offline") && !me && (
        <SignInPrompt title="Chưa có tài khoản thì không lưu gì cả">Mỗi lần kiểm xong là thôi. Tạo tài khoản nếu bạn muốn xem lại những tin đã kiểm.</SignInPrompt>
      )}
      {me && !me.save_history && (
        <p className="rounded-sp bg-sp-sand px-4 py-3">
          Bạn đang tắt lưu lịch sử, nên tin mới không hiện ở đây.{" "}
          <Link className="sp-link" href="/app/cai-dat">
            Mở Cài đặt
          </Link>
        </p>
      )}
      {me && <List />}
    </div>
  );
}

function List() {
  const toast = useToast();
  const [items, setItems] = useState<Item[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Item | null>(null);

  const load = useCallback(async (before: string | null) => {
    setFailure(null);
    setBusy(true);
    try {
      const page = await sp.get<Page>(`/checks?limit=20${before ? `&before=${encodeURIComponent(before)}` : ""}`);
      setItems((old) => (before ? [...(old ?? []), ...page.items] : page.items));
      setNext(page.next_before);
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(false);
    }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu từ máy chủ
  useEffect(() => void load(null), [load]);

  async function remove(item: Item) {
    try {
      await sp.del(`/checks/${item.id}`);
      setItems((old) => old?.filter((other) => other.id !== item.id) ?? null);
      toast("Đã xóa.");
    } catch (error) {
      toast(errorText(error), "alert");
    }
    setRemoving(null);
  }

  if (failure && !items) return <ErrorState error={failure} onRetry={() => void load(null)} />;
  if (!items) return <Skeleton lines={6} />;
  if (!items.length)
    return (
      <EmptyState title="Chưa kiểm tin nào" action={<ButtonLink href="/app">Kiểm tin đầu tiên</ButtonLink>}>
        Những tin bạn kiểm sẽ nằm ở đây, đã che số điện thoại và số tài khoản.
      </EmptyState>
    );
  return (
    <>
      <ul className="divide-y divide-sp-line border-y border-sp-line">
        {items.map((item) => (
          <li key={item.id}>
            <details>
              <summary className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 py-4">
                <VerdictBadge level={item.level} label={item.label} />
                <Icon name="chevron-down" className="sp-caret row-span-3" />
                <span className="font-semibold">{item.headline}</span>
                <span className="text-sp-sm text-sp-mute">{when(item.created_at)}</span>
              </summary>
              <div className="grid gap-3 pb-5">
                {item.excerpt && <p className="sp-quote">{item.excerpt}</p>}
                {item.signals.length > 0 && (
                  <ul className="grid list-disc gap-1 pl-6">
                    {item.signals.map((signal) => (
                      <li key={signal.code + signal.text}>{signal.text}</li>
                    ))}
                  </ul>
                )}
                <Button variant="quiet" size="sm" icon="trash" className="-ml-3 w-fit" onClick={() => setRemoving(item)}>
                  Xóa lượt này
                </Button>
              </div>
            </details>
          </li>
        ))}
      </ul>
      {failure !== null && <ErrorState error={failure} onRetry={() => void load(next)} />}
      {next && !failure && (
        <Button variant="line" className="w-fit" busy={busy} busyText="Đang tải" onClick={() => void load(next)}>
          Xem thêm
        </Button>
      )}
      <Sheet open={removing !== null} onClose={() => setRemoving(null)} title="Xóa lượt kiểm này?">
        <p>Xóa là mất hẳn, không lấy lại được.</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="danger" onClick={() => removing && void remove(removing)}>
            Xóa
          </Button>
          <Button variant="line" onClick={() => setRemoving(null)}>
            Giữ lại
          </Button>
        </div>
      </Sheet>
    </>
  );
}
