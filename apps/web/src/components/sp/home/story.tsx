"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { PauseMark } from "../brand";

// Một cuộc lừa đảo theo từng phút. Chữ là danh sách cuộn bình thường (đọc được khi không có JS hay tắt chuyển động); hai mảng
// mực ở hai bên ép dần vào theo áp lực của kẻ gian, tới bước dừng thì bật ra thành dấu tạm dừng, rồi rút hẳn.
const STEPS: { time: string; note: string; body: ReactNode }[] = [
  { time: "09:12", note: "Một số lạ gọi tới.", body: <blockquote>“Tôi là công an. Căn cước của chú dính vào một vụ rửa tiền.”</blockquote> },
  { time: "09:15", note: "Chú hỏi lại, bên kia gạt đi.", body: <blockquote>“Không được kể với người nhà. Kể ra là cả nhà bị liên lụy.”</blockquote> },
  { time: "09:31", note: "Máy vẫn chưa được cúp.", body: <blockquote>“Chuyển hết sang tài khoản tạm giữ. Làm ngay, trước mười giờ.”</blockquote> },
  {
    time: "09:34",
    note: "Chú mở app ngân hàng.",
    body: (
      <div className="sp-story-pause">
        <PauseMark size={64} state="closed" />
        <p className="font-serif text-sp-h2">Có ai đang giục bác chuyển tiền không?</p>
        <p className="max-w-md text-sp-mute">SafePause đứng ở đây: sau lời hối thúc, trước khi tiền đi. Câu hỏi chạy trên máy, không cần mạng.</p>
      </div>
    ),
  },
  {
    time: "09:36",
    note: "Chú gửi con gái xem giúp.",
    body: (
      <>
        <blockquote>“Ba ơi, công an không làm việc qua điện thoại đâu. Ba cúp máy đi.”</blockquote>
        <p className="mt-3 text-sp-lead">Tiền vẫn nằm trong tài khoản.</p>
      </>
    ),
  },
];

export function Story() {
  const [step, setStep] = useState(-1);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const items = [...(list.current?.children ?? [])];
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const index = items.indexOf(entry.target);
          if (entry.isIntersecting) setStep(index);
          else if (index === 0 && entry.boundingClientRect.top > 0) setStep(-1); // cuộn ngược lên khỏi câu chuyện
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    items.forEach((item) => seen.observe(item));
    return () => seen.disconnect();
  }, []);

  return (
    <section aria-labelledby="chuyen" className="sp-story" data-step={step}>
      <div className="sp-wrap pt-[var(--sp-section)] pb-4">
        <h2 id="chuyen" className="max-w-4xl font-serif text-sp-h2">
          Kẻ gian cần hai thứ: bạn vội, và bạn ở một mình.
        </h2>
        <p className="mt-3 max-w-2xl text-sp-mute">Một cuộc gọi giả công an, dựng lại từ thủ đoạn phổ biến. Nhân vật không có thật.</p>
      </div>
      <div className="relative">
        <div className="sp-story-walls" aria-hidden="true">
          <div>
            <span />
            <span />
          </div>
        </div>
        <ol ref={list} className="relative">
          {STEPS.map((item, index) => (
            <li key={item.time} className="sp-story-step" data-on={index === step}>
              <p className="sp-story-note">
                <time className="sp-num">{item.time}</time> {item.note}
              </p>
              {item.body}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
