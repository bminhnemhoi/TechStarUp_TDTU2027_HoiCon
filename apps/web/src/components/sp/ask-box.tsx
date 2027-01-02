"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { maskText } from "@/lib/sp/device/mask";
import { readStore, writeStore } from "@/lib/sp/device/store";
import { useAsk } from "@/lib/sp/use-ask";
import { PauseMark } from "./brand";
import { Button } from "./ui";

/** Tin mẫu: soạn theo thủ đoạn phổ biến, số điện thoại và tên miền hư cấu. */
export const SAMPLES = [
  {
    label: "“Công an” nhắn tin",
    text: "Tôi là cán bộ công an phường. Căn cước của anh đang liên quan một vụ rửa tiền. Anh kết bạn Zalo số 0900 000 001 để làm việc, tuyệt đối không nói với người nhà. Trước 11 giờ anh chuyển tiền vào tài khoản tạm giữ để xác minh, không là có lệnh bắt.",
  },
  {
    label: "Việc nhẹ 500k",
    text: "Bên em tuyển cộng tác viên chốt đơn tại nhà, ngày làm 15 phút nhận 500k. Chị chỉ cần đặt cọc 200.000đ để kích hoạt nhiệm vụ đầu tiên, xong bên em hoàn cả cọc lẫn hoa hồng. Chị nhắn Telegram để nhận việc luôn, hôm nay còn 2 suất.",
  },
  {
    label: "Link bưu phẩm",
    text: "Buu dien VN: Buu pham cua ban khong giao duoc do sai dia chi. Cap nhat dia chi va dong phi giao lai 9.500d trong 12h tai https://vnpost-giaolai.example/xacnhan neu khong se bi huy.",
  },
] as const;

const Checking = () => (
  <div className="grid h-full min-h-72 place-content-center justify-items-center gap-5 bg-sp-deep text-sp-on-ink" role="status">
    <PauseMark state="checking" size={132} onInk />
    <p className="text-sp-lead font-medium">Đang đối chiếu…</p>
  </div>
);
const AskAnswer = dynamic(() => import("./home/ask-answer"), { ssr: false, loading: Checking });

/** Ô hỏi nhanh ở trang chủ: hai mảng của dấu tạm dừng. Đang kiểm thì hai mảng tách ra, kết luận đi ra từ khe. */
export function AskBox({ heading, aside }: { heading: ReactNode; /** Mảng bên phải lúc chưa hỏi gì. */ aside: ReactNode }) {
  const id = useId();
  const [text, setText] = useState("");
  const [empty, setEmpty] = useState(false);
  const [noAi, setNoAi] = useState(false);
  const { state, ask, reset } = useAsk();
  const answer = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const busy = state.phase === "running";
  const open = state.phase !== "idle";
  const waiting = busy && state.result === null;
  const masked = maskText(text) !== text;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lựa chọn lưu trên máy, chỉ biết ở trình duyệt; dùng chung với /app
    setNoAi(readStore("no-ai") ?? false);
  }, []);

  function submit(value = text) {
    if (!value.trim()) {
      setEmpty(true);
      input.current?.focus();
      return;
    }
    setEmpty(false);
    void ask(value, { ai: !noAi });
  }

  // Trên điện thoại, kết quả nằm dưới ô nhập: đưa người dùng tới đó.
  useEffect(() => {
    const el = answer.current;
    if (!open || !el) return;
    const { top } = el.getBoundingClientRect();
    if (top > innerHeight * 0.45 || top < 0) el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [open]);

  const again = (clear: boolean) => {
    reset();
    if (clear) setText("");
    input.current?.focus();
  };

  return (
    <section className="sp-ask" data-open={open} data-busy={busy} aria-labelledby={`${id}-h`}>
      <div className="sp-ask-in sp-on-ink">
        <div id={`${id}-h`}>{heading}</div>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="sp-field">
            <label className="sp-label" htmlFor={id}>
              Tin nhắn, đường link hoặc số tài khoản
            </label>
            <textarea
              ref={input}
              id={id}
              className="sp-input sp-ask-text"
              value={text}
              maxLength={4000}
              rows={4}
              placeholder="Chép nguyên tin bạn nhận được rồi dán vào đây"
              aria-invalid={empty || undefined}
              aria-describedby={`${id}-note`}
              onChange={(event) => {
                setText(event.target.value);
                setEmpty(false);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) submit();
              }}
            />
            {empty && (
              <p className="font-semibold text-sp-stop-glow" role="alert">
                Ô này còn trống. Dán tin nhắn vào, hoặc bấm thử một tin mẫu bên dưới.
              </p>
            )}
          </div>
          <div className="sp-ask-go">
            <Button type="submit" variant="stop" size="lg" busy={waiting} busyText="Đang kiểm">
              Kiểm tin này
            </Button>
            <p id={`${id}-note`} className="text-sp-sm text-sp-on-ink-mute">
              SafePause chỉ xem tin khi bạn bấm nút này. {masked ? "Các dãy số trong tin sẽ được che ngay trên máy" : "Số điện thoại, số tài khoản được che ngay trên máy"}
              {noAi ? " rồi chỉ so với luật và dữ liệu." : " trước khi gửi cho trợ lý AI đọc."}
            </p>
          </div>
          <label className="flex w-fit items-center gap-2.5 text-sp-sm text-sp-on-ink-mute">
            <input
              type="checkbox"
              className="size-5"
              checked={noAi}
              onChange={(event) => {
                setNoAi(event.target.checked);
                writeStore("no-ai", event.target.checked || null);
              }}
            />
            Không dùng trợ lý AI
          </label>
          <div className="grid gap-2">
            <p className="text-sp-sm text-sp-on-ink-mute">Chưa có tin nào? Thử một tin mẫu:</p>
            <div className="flex flex-wrap gap-2">
              {SAMPLES.map((sample) => (
                <Button
                  key={sample.label}
                  variant="line"
                  size="sm"
                  disabled={waiting}
                  onClick={() => {
                    setText(sample.text);
                    submit(sample.text);
                  }}
                >
                  {sample.label}
                </Button>
              ))}
            </div>
          </div>
        </form>
      </div>

      <span className="sp-ask-gap" aria-hidden="true" />

      <div className="sp-ask-out">
        {aside}
        {open && (
          <div ref={answer} className="sp-ask-answer" data-phase={waiting ? "checking" : "answer"}>
            {waiting ? <Checking /> : <AskAnswer state={state} onAgain={() => again(true)} onEdit={() => again(false)} onRetry={() => submit()} />}
          </div>
        )}
      </div>
    </section>
  );
}
