"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import data from "../../../../../../data/safepause/banks.vn.json";
import { readStore, writeStore, type Stored } from "@/lib/sp/device/store";
import { Icon } from "../icons";
import { Button, ButtonLink, Field, TextArea } from "../ui";

// Danh bạ đóng sẵn trong trang (cùng tệp mà GET /v2/golden/banks trả về): mở được ngay cả khi mất mạng hay máy chủ bận.
type Bank = (typeof data.banks)[number];
const agency = (id: string) => data.agencies.find((item) => item.id === id)!;
const date = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("vi-VN");

/** iPhone không gọi được liên kết có dấu * (SHB, LPBank): nút gọi dùng số còn lại, số * ghi ra để tự bấm. */
function dialable(bank: Bank): string | null {
  return [bank.hotline, bank.hotline_alt].find((number) => number && !number.startsWith("*")) ?? null;
}

type Progress = Stored["golden"];
const EMPTY: Progress = { bank: "", done: [] };

export function GoldenScreen() {
  const [progress, setProgress] = useState<Progress>(EMPTY);
  useEffect(() => {
    const stored = readStore("golden");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc dữ liệu lưu trên máy, chỉ có ở trình duyệt
    if (stored) setProgress(stored);
  }, []);
  const save = (change: Partial<Progress>) => {
    const next = { ...progress, ...change };
    setProgress(next);
    writeStore("golden", next); // gọi điện xong quay lại, trình duyệt có thể đã tải lại trang
  };
  const bank = data.banks.find((item) => item.id === progress.bank);
  const step = (id: string) => ({
    done: progress.done.includes(id),
    onToggle: () => save({ done: progress.done.includes(id) ? progress.done.filter((item) => item !== id) : [...progress.done, id] }),
  });

  return (
    <div className="grid gap-7 text-sp-lead">
      <div>
        <h1 className="font-serif text-sp-h2">Đã lỡ chuyển tiền? Làm lần lượt từng việc</h1>
        <p className="mt-2">Báo càng sớm, kẻ gian càng ít thời gian chuyển tiền đi nơi khác. Không ai hứa chắc lấy lại được tiền, nên ai hứa thì đừng tin.</p>
      </div>

      <ol className="sp-golden">
        <Step title="Gọi ngân hàng nơi tiền vừa đi" when="Ngay bây giờ" {...step("bank")}>
          <label className="grid gap-1.5 font-semibold">
            Bạn chuyển từ ngân hàng hoặc ví nào?
            <select className="sp-input text-sp-lead! font-normal" value={progress.bank} onChange={(event) => save({ bank: event.target.value })}>
              <option value="">Chọn trong danh sách</option>
              {(["bank", "wallet"] as const).map((kind) => (
                <optgroup key={kind} label={kind === "bank" ? "Ngân hàng" : "Ví điện tử"}>
                  {data.banks
                    .filter((item) => item.kind === kind)
                    .toSorted((a, b) => a.short.localeCompare(b.short, "vi"))
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.short}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          {bank && <BankCard bank={bank} />}
        </Step>

        <Step title="Đã cài ứng dụng lạ, hoặc cho người khác xem màn hình?" when="Ngay bây giờ" {...step("device")}>
          <p>Bật chế độ máy bay trên máy đó, đừng mở app ngân hàng. Mượn máy khác để gọi ngân hàng và đổi mật khẩu.</p>
        </Step>

        <Step title="Giữ lại bằng chứng" when="Trong 30 phút" {...step("proof")}>
          <p>Đừng xóa cuộc trò chuyện. Chụp màn hình tin nhắn, số gọi đến, đường link, biên lai chuyển tiền và số tài khoản nhận.</p>
        </Step>

        <Step title="Trình báo công an" when="Trong hôm nay" {...step("police")}>
          <p>Tới {agency("cong_an_xa").name.toLowerCase()}, mang theo bằng chứng và đơn trình báo soạn ở dưới. Đang bị đe dọa hoặc có người sắp tới lấy tiền thì gọi 113 ngay.</p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="tel:113" variant="line" icon="phone">
              Gọi 113
            </ButtonLink>
            <ButtonLink href="#don-trinh-bao" variant="line" icon="edit">
              Soạn đơn
            </ButtonLink>
          </div>
          <details>
            <summary className="flex min-h-12 items-center gap-2 font-semibold">
              <Icon name="chevron-down" className="sp-caret flex-none" />
              Gửi tố giác qua VNeID
            </summary>
            <ul className="mt-1 grid list-disc gap-1 pl-6">
              {agency("vneid").steps?.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="mt-2 text-sp-base text-sp-mute">
              {agency("vneid").note} <Source url={agency("vneid").source_url}>Bài của Bộ Công an</Source>
            </p>
          </details>
        </Step>

        <Step title="Coi chừng bị lừa lần hai" when="Những ngày sau" {...step("again")}>
          <p>Người tự xưng luật sư, công an hay chuyên gia hứa lấy lại tiền rồi đòi phí trước là kẻ gian. Đừng chuyển thêm đồng nào.</p>
        </Step>
      </ol>

      <Report bank={bank?.short ?? ""} />

      <p className="text-sp-base text-sp-mute">
        Các việc trên theo khuyến cáo của{" "}
        <Source url="https://cafef.vn/canh-giac-voi-lua-dao-lan-hai-sau-khi-mat-tien-188260831155826124.chn">Công an TP. Đà Nẵng (Thời báo Ngân hàng, 31/8/2026)</Source>,{" "}
        <Source url="https://baovanhoa.vn/nghi-vua-bi-lua-qua-tin-nhan-30-phut-dau-can-lam-gi-de-giu-tien.html">Báo Văn hóa, 10/11/2026</Source> và{" "}
        <Source url={agency("cong_an_xa").source_url}>hướng dẫn tố giác của Bộ Công an</Source>.
      </p>
      {(progress.bank || progress.done.length > 0) && (
        <Button variant="quiet" size="sm" className="-ml-3 w-fit" onClick={() => (writeStore("golden", null), setProgress(EMPTY))}>
          Xóa dấu đã làm, bắt đầu lại
        </Button>
      )}
    </div>
  );
}

const Source = ({ url, children }: { url: string; children: ReactNode }) => (
  <a className="sp-link" href={url} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

function Step({ title, when, done, onToggle, children }: { title: string; when: string; done: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <li data-done={done}>
      <p className="text-sp-base font-semibold text-sp-stop-text">{when}</p>
      <h2 className="text-sp-h4">{title}</h2>
      <div className="mt-3 grid gap-4">{children}</div>
      <label className="mt-3 flex min-h-16 w-fit items-center gap-3 pr-4 font-semibold">
        <input type="checkbox" checked={done} onChange={onToggle} className="size-7" />
        Đã làm xong
      </label>
    </li>
  );
}

function BankCard({ bank }: { bank: Bank }) {
  const number = dialable(bank);
  return (
    <div className="grid gap-3">
      {number ? (
        <a className="sp-btn" data-variant="stop" data-size="xl" href={`tel:${number.replace(/\s/g, "")}`}>
          <Icon name="phone" size={28} />
          Gọi {number}
        </a>
      ) : (
        <p className="flex gap-3 rounded-sp bg-sp-warn-tint p-4 font-semibold">
          <Icon name="info" className="mt-1 flex-none" />
          Xem số ở mặt sau thẻ, hoặc trong app {bank.short}, rồi gọi số đó.
        </p>
      )}
      {bank.hotline?.startsWith("*") && <p>Hoặc tự bấm số {bank.hotline}.</p>}
      {number && <p>{bank.lock_hint}</p>}
      <p className="text-sp-base text-sp-mute">
        {number && bank.hotline_source_url ? (
          <>
            Số lấy từ <Source url={bank.hotline_source_url}>nguồn chính thức của {bank.short}</Source>, kiểm ngày {date(bank.checked_at)}. Trong máy có sẵn số khác thì tin số ở mặt sau thẻ.
          </>
        ) : (
          <>Chúng tôi chưa xác minh được số của {bank.short} nên không ghi ở đây.</>
        )}
      </p>
    </div>
  );
}

const BLANK = "....................................";

/** Đơn soạn bằng mẫu ngay trên máy. Nội dung, kể cả số tài khoản, không gửi đi đâu nên ghi đủ được để nộp công an. */
function Report({ bank }: { bank: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [lines, setLines] = useState<string[] | null>(null);
  const paper = useRef<HTMLDivElement>(null);

  function compose(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const get = (name: string) => String(values.get(name) ?? "").trim();
    const when = get("when") ? new Date(get("when")).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : BLANK;
    const amount = Number(get("amount").replace(/\D/g, ""));
    setLines([
      `Vào lúc ${when}, tôi bị lừa chuyển số tiền ${amount ? `${amount.toLocaleString("vi-VN")} đồng` : BLANK} từ ${get("from") || BLANK}.`,
      `Tài khoản nhận tiền: ${get("to") || BLANK}.`,
      `Số điện thoại, tài khoản mạng xã hội, đường link kẻ gian đã dùng: ${get("contact") || BLANK}.`,
      `Diễn biến: ${get("story") || BLANK}`,
      "Tài liệu kèm theo: ảnh chụp tin nhắn, lịch sử cuộc gọi, biên lai chuyển tiền.",
      "Tôi đề nghị cơ quan công an xác minh, xử lý theo quy định và hỗ trợ ngăn chặn, thu hồi số tiền trên. Tôi cam đoan nội dung trình báo là đúng sự thật.",
    ]);
    requestAnimationFrame(() => paper.current?.focus());
  }

  function download() {
    const body = paper.current?.innerText ?? "";
    const url = URL.createObjectURL(new Blob(["﻿", body], { type: "text/plain;charset=utf-8" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: "don-trinh-bao.txt" });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <section id="don-trinh-bao" aria-labelledby="don-tieu-de" className="scroll-mt-6 border-t border-sp-line pt-7">
      <h2 id="don-tieu-de" className="font-serif text-sp-h3">
        Soạn đơn trình báo
      </h2>
      <p className="mt-2">Nhớ được gì thì ghi, chỗ nào trống tự điền tay sau. Đơn làm ngay trên máy này, không gửi đi đâu.</p>
      <form ref={form} className="mt-5 grid gap-4" onSubmit={compose}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Chuyển lúc nào" name="when" type="datetime-local" />
          <Field label="Số tiền (đồng)" name="amount" inputMode="numeric" maxLength={18} placeholder="5.000.000" />
        </div>
        <Field key={bank} label="Chuyển từ ngân hàng hoặc ví" name="from" maxLength={80} defaultValue={bank} />
        <Field label="Tài khoản nhận" name="to" maxLength={160} hint="Số tài khoản, tên, ngân hàng. Có trong biên lai." />
        <Field label="Số điện thoại, Zalo, link của kẻ gian" name="contact" maxLength={300} />
        <TextArea label="Chuyện xảy ra thế nào" name="story" rows={5} maxLength={2000} hint="Ai liên lạc, họ nói gì, bạn đã làm gì." />
        <Button type="submit" className="w-fit">
          Soạn đơn
        </Button>
      </form>

      {lines && (
        <div className="mt-6 grid gap-4">
          <div ref={paper} tabIndex={-1} className="sp-paper" aria-label="Đơn trình báo">
            <p className="text-center font-bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
            <p className="text-center font-bold">Độc lập - Tự do - Hạnh phúc</p>
            <p className="mt-5 text-center text-[1.2em] font-bold">ĐƠN TRÌNH BÁO</p>
            <p className="text-center">Về việc bị lừa đảo chiếm đoạt tài sản</p>
            <p className="mt-4">Kính gửi: Công an {BLANK}</p>
            {["Tôi tên là", "Ngày sinh", "Số căn cước", "Nơi ở hiện tại", "Điện thoại"].map((label) => (
              <p key={label}>
                {label}: {BLANK}
              </p>
            ))}
            {lines.map((line) => (
              <p key={line} className="mt-2 whitespace-pre-line">
                {line}
              </p>
            ))}
            <p className="mt-5 text-right">........, ngày ..... tháng ..... năm ........</p>
            <p className="text-right font-bold">Người viết đơn</p>
            <p className="h-16 text-right">(ký, ghi rõ họ tên)</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button icon="download" onClick={() => window.print()}>
              In hoặc lưu PDF
            </Button>
            <Button variant="line" onClick={download}>
              Tải bản chữ
            </Button>
          </div>
          <p className="text-sp-base text-sp-mute">Đây là mẫu tham khảo. Nơi tiếp nhận có thể đưa mẫu khác, bạn chép nội dung sang là được.</p>
        </div>
      )}
    </section>
  );
}
