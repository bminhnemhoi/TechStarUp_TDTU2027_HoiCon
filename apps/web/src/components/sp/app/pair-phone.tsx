"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { errorText, sp, type Me } from "@/lib/sp/api";
import { Icon } from "../icons";
import { QrCode } from "../qr-code";
import { Button, Field } from "../ui";
import { useSession } from "./session";

const POLL_MS = 4000;
const phones = (me: Me | null) => (me?.circle?.members ?? []).filter((member) => member.is_phone);
const clock = (iso: string) => new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

/** Con xin mã 6 số, máy của ba mẹ nhập hoặc quét là vào vòng tin cậy (P2-23). Tự nhận ra lúc máy kia ghép xong. */
export function PairPhone({ onDone }: { onDone: () => void }) {
  const { me, setMe } = useSession();
  const [name, setName] = useState("");
  const [made, setMade] = useState<{ code: string; expires_at: string } | null>(null);
  const [expired, setExpired] = useState(false);
  const [joined, setJoined] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const before = useRef(new Set<string>());

  useEffect(() => {
    if (!made || joined || expired) return;
    const timer = setInterval(async () => {
      const next = await sp.get<Me>("/me").catch(() => null); // rớt mạng một nhịp: nhịp sau hỏi lại
      const phone = phones(next).find((member) => !before.current.has(member.id));
      if (next && phone) {
        setMe(next);
        setJoined(phone.display_name);
      } else if (Date.now() >= Date.parse(made.expires_at)) setExpired(true);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [made, joined, expired, setMe]);

  async function create(event?: FormEvent) {
    event?.preventDefault();
    if (!name.trim()) return setProblem("Bạn ghi tên gọi, ví dụ Mẹ.");
    setBusy(true);
    setProblem(null);
    before.current = new Set(phones(me).map((member) => member.id));
    try {
      setMade(await sp.post<{ code: string; expires_at: string }>("/circle/phone-codes", { name: name.trim() }));
      setExpired(false);
    } catch (error) {
      setProblem(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  if (joined) {
    return (
      <div className="grid gap-4" role="status">
        <p className="flex items-center gap-3 text-sp-lead font-semibold">
          <Icon name="check" size={28} className="flex-none" />
          Đã ghép máy của {joined}
        </p>
        <p>Còn hai việc:</p>
        <ol className="grid list-decimal gap-2 pl-6">
          <li>Trên máy đó, bấm đồng ý rồi chọn “Khi nào báo người thân”. Chọn xong thì máy mới tự báo cho bạn.</li>
          <li>Trên máy bạn đang cầm, bật “Báo ngay trên máy này” ở mục Người thân. Chưa bật thì lời báo tới mà máy không kêu.</li>
        </ol>
        <Button size="lg" onClick={onDone}>
          Xong
        </Button>
      </div>
    );
  }
  if (!made) {
    return (
      <form className="grid gap-6" onSubmit={create} noValidate>
        <Field label="Bạn gọi người cầm máy là gì?" hint="Tên này hiện trong lời báo gửi cho bạn." placeholder="Mẹ" maxLength={20} autoComplete="off" value={name} error={problem} onChange={(event) => setName(event.target.value)} />
        <Button type="submit" size="lg" busy={busy} busyText="Đang tạo mã">
          Tạo mã ghép
        </Button>
      </form>
    );
  }
  if (expired) {
    return (
      <div className="grid gap-4">
        <p role="alert">Mã đã hết hạn. Tạo mã mới rồi nhập trên máy của {name.trim()}.</p>
        <Button size="lg" busy={busy} busyText="Đang tạo mã" onClick={() => create()}>
          Tạo mã mới
        </Button>
        {problem && (
          <p role="alert" className="font-semibold text-sp-danger-text">
            {problem}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      <p>Trên máy của {name.trim()}, mở SafePause, bấm “Kết nối”, rồi quét hình này hoặc nhập 6 số.</p>
      <p className="text-sp-sm text-sp-mute">Không thấy “Kết nối” là máy đó đang dùng bản khác. Bản có mục này do đội SafePause cài giúp.</p>
      <div className="mx-auto w-full max-w-52">
        <QrCode path={made.code} raw label="Mã QR để ghép máy" />
      </div>
      <p className="text-center font-serif text-sp-h2 tabular-nums tracking-[0.12em] select-all" aria-label={`Mã ghép ${made.code.split("").join(" ")}`}>
        {made.code}
      </p>
      <p role="status" className="text-center text-sp-sm text-pretty text-sp-mute">
        Đang chờ máy của {name.trim()}. Mã dùng một lần, tới {clock(made.expires_at)}. Đừng đọc mã cho người lạ.
      </p>
    </div>
  );
}
