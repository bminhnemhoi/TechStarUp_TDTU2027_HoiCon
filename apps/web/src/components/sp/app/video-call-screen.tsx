"use client";

import { useState } from "react";
import { Icon } from "../icons";
import { LineLink } from "../ui";
import { Choice, Frame, useStepHeading } from "./call-frame";

// Xác minh người gọi video (docs/research/R16-deepfake-cuoc-goi-video.md mục 5.1). Mở lúc ĐANG GỌI: không mạng, không AI,
// không tự đọc to, không lưu gì. App không xem được cuộc gọi, nên KHÔNG BAO GIỜ kết luận là người thật; thử thách chỉ
// thêm lý do để cúp máy, hình vẫn bình thường thì vẫn phải gọi lại.
type Step = "verify" | "challenge" | "broken" | "normal" | "help";

/** Người GỌI làm. Che mặt và ấn mặt làm hỏng video giả nhiều nhất; quay đầu gần như vô ích nên không có ở đây (R16 [5]). */
const MOVES = ["Đưa bàn tay chậm ngang qua mặt giúp tôi.", "Ấn ngón tay vào má giúp tôi.", "Cầm tờ giấy che một bên mặt giúp tôi."];
const pick = (last?: string) => {
  const rest = MOVES.filter((move) => move !== last);
  return rest[Math.floor(Math.random() * rest.length)];
};

const MESSAGE = "Có người gọi video xưng là người nhà, hỏi tiền mình. Gọi lại cho mình ngay nhé.";
const SMS = `sms:?&body=${encodeURIComponent(MESSAGE)}`; // "?&" chạy được trên cả iPhone lẫn Android

export function VideoCallScreen() {
  const [step, setStep] = useState<Step>("verify");
  const [move, setMove] = useState(MOVES[0]);
  const heading = useStepHeading(step);

  const title = (text: string) => (
    <h1 ref={heading} tabIndex={-1} className="font-serif text-[2rem] leading-[1.22] font-semibold text-balance outline-none!">
      {text}
    </h1>
  );
  const callBack = (
    <div className="grid gap-3">
      {/* Bàn phím mở trống: app không đọc danh bạ, bác tự chọn số đã lưu. */}
      <a href="tel:" className="sp-btn" data-variant="primary" data-size="xl">
        Mở điện thoại gọi lại
      </a>
      <p>Chạm Danh bạ, chọn tên người đó.</p>
      <Choice quiet onClick={() => setStep("help")}>
        Nhờ người nhà gọi lại
      </Choice>
    </div>
  );

  return (
    <Frame
      tone="live"
      intro="Trợ lý AI SafePause. Tôi không xem cuộc gọi của bác."
      foot={
        <>
          Họ bảo bác quay mặt, ngước lên? <strong className="text-sp-stop-text">Đừng làm theo.</strong> Họ có thể quay lại mặt bác để mở tài khoản.
        </>
      }
    >
      <main key={step} className="sp-call-body sp-step grid content-center gap-4">
        {step === "verify" && (
          <>
            {title("Người thân gọi video hỏi tiền?")}
            <p>Mặt và giọng bây giờ làm giả được.</p>
            <ol className="sp-call-steps">
              <li>
                <strong>Chưa chuyển tiền</strong> khi đang gọi.
              </li>
              <li>
                <strong>Hỏi mật khẩu gia đình</strong>, hoặc một chuyện chỉ hai người biết. Sai hay lảng đi thì cúp máy.
              </li>
              <li>
                Đúng cũng vẫn <strong>cúp máy, gọi lại số đã lưu</strong>, không qua Zalo.
              </li>
            </ol>
            {callBack}
            <div className="flex flex-wrap items-center justify-between gap-x-6">
              <TextButton
                onClick={() => {
                  setMove(pick());
                  setStep("challenge");
                }}
              >
                Bảo họ làm thử một động tác
              </TextButton>
              <Close />
            </div>
          </>
        )}

        {step === "challenge" && (
          <>
            {title("Bảo người gọi làm thử")}
            <p className="sp-call-say" aria-live="polite">
              Nói: “{move}”
            </p>
            <p>Nhớ câu này, quay lại cuộc gọi để nói và nhìn, rồi mở lại đây.</p>
            <h2 className="font-serif text-sp-h3">Hình thế nào?</h2>
            <div className="grid gap-3">
              <Choice onClick={() => setStep("broken")}>Méo, nhòe, hoặc không chịu làm</Choice>
              <Choice quiet onClick={() => setStep("normal")}>
                Vẫn bình thường
              </Choice>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-6">
              <TextButton onClick={() => setMove(pick(move))}>Đổi động tác</TextButton>
              <TextButton onClick={() => setStep("verify")}>Quay lại</TextButton>
            </div>
          </>
        )}

        {(step === "broken" || step === "normal") && (
          <>
            <div className="sp-answer" data-level={step === "broken" ? "critical" : "unknown"}>
              <Icon name={step === "broken" ? "stop" : "help"} size={36} className={step === "normal" ? "text-sp-ink" : undefined} />
              <div className={step === "normal" ? "text-sp-ink" : undefined}>{title(step === "broken" ? "Đáng ngờ. Cúp máy." : "Vẫn có thể là giả. Cúp máy, gọi lại số đã lưu.")}</div>
            </div>
            <p>
              {step === "broken"
                ? "Cúp xong, gọi lại số đã lưu bằng cuộc gọi thường. Họ gọi video lại thì đừng nghe."
                : "Công cụ làm giả đời mới có thể qua được động tác này. Chưa chuyển tiền khi đang gọi."}
            </p>
            {callBack}
            <div className="flex flex-wrap items-center justify-between gap-x-2">
              <LineLink href="/app/gio-vang" icon="clock">
                Lỡ chuyển? Mở Giờ vàng
              </LineLink>
              <Close />
            </div>
          </>
        )}

        {step === "help" && (
          <>
            {title("Nhờ một người nhà khác gọi cho bác")}
            <p>Đừng gửi cho người đang gọi. Zalo của họ có thể đã bị chiếm. Trong lúc chờ, khoan chuyển tiền.</p>
            <p className="sp-call-say">“{MESSAGE}”</p>
            <div className="grid gap-3">
              <a
                href={SMS}
                className="sp-btn"
                data-variant="primary"
                data-size="xl"
                onClick={(event) => {
                  if (!("share" in navigator)) return; // không có bảng chia sẻ: để liên kết mở app tin nhắn
                  event.preventDefault();
                  navigator.share({ text: MESSAGE }).catch((error: Error) => {
                    if (error.name !== "AbortError") location.href = SMS;
                  });
                }}
              >
                Gửi lời này
              </a>
              <Choice quiet onClick={() => setStep("verify")}>
                Quay lại
              </Choice>
            </div>
          </>
        )}
      </main>
    </Frame>
  );
}

const TextButton = ({ onClick, children }: { onClick: () => void; children: string }) => (
  <button type="button" className="min-h-16 rounded-sp font-semibold underline underline-offset-4" onClick={onClick}>
    {children}
  </button>
);

const Close = () => (
  <a href="/app" className="ml-auto flex min-h-16 min-w-16 items-center justify-end font-semibold underline underline-offset-4">
    Đóng
  </a>
);
