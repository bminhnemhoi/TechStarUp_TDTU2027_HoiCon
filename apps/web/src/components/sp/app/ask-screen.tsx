"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CheckChannel, CheckKind } from "@/lib/sp/api";
import { hashPhone, maskText, prepare } from "@/lib/sp/device/mask";
import { OcrError, readImage, type OcrProgress } from "@/lib/sp/device/ocr";
import { parseVietQr, readQrFromImage, type VietQr } from "@/lib/sp/device/qr";
import { canDictate, dictate } from "@/lib/sp/device/speech";
import { readStore, writeStore } from "@/lib/sp/device/store";
import { useAsk } from "@/lib/sp/use-ask";
import { SAMPLES } from "../ask-box";
import { PauseMark } from "../brand";
import { Icon, type IconName } from "../icons";
import { Button, Checkbox } from "../ui";
import { Answer } from "./answer";
import { WaitingForFamily } from "./ask-family";
import { QrScanner } from "./qr-scanner";
import { useSession } from "./session";

type Intake = { text: string; channel: string };
declare global {
  interface Window {
    /** Đặt bởi đoạn mã đầu trang (app/app/page.tsx): đọc phần sau dấu # rồi xóa khỏi thanh địa chỉ. */
    __spTake?: () => Intake | null;
  }
}

/** Chỉ một con số ⇒ số điện thoại hoặc tài khoản; chỉ một liên kết ⇒ link; còn lại là tin nhắn. */
async function detectKind(text: string): Promise<CheckKind> {
  const value = text.trim();
  if (/^[+\d][\d\s.\-()]{5,24}$/.test(value)) return (await hashPhone(value)) ? "phone" : "account";
  const { links } = await prepare(value);
  return links.length === 1 && !/\s/.test(value) ? "link" : "text";
}

/** Phím tắt iPhone chuyển chữ qua địa chỉ: dài hơn mức này thì cắt và báo rõ (R6). */
const SHORTCUT_MAX = 2000;
const GUIDES: { href: string; icon: IconName; label: string }[] = [
  { href: "/goi-video", icon: "video", label: "Người thân gọi video hỏi tiền" },
  { href: "/app/thu-tuc", icon: "edit", label: "Làm thủ tục đúng kênh" },
];
const money = new Intl.NumberFormat("vi-VN");

export function AskScreen() {
  const { status, me } = useSession();
  const { state, ask, reset } = useAsk();
  const [text, setText] = useState("");
  const [kind, setKind] = useState<CheckKind | null>(null); // null = tự nhận loại từ chữ
  const [channel, setChannel] = useState<CheckChannel>("web");
  const [note, setNote] = useState<string | null>(null);
  const [reading, setReading] = useState<OcrProgress | null>(null);
  const [vietQr, setVietQr] = useState<VietQr | null>(null);
  const [scanning, setScanning] = useState(false);
  const [listening, setListening] = useState(false);
  const [voice, setVoice] = useState(false);
  const [noAi, setNoAi] = useState(false);
  const [ready, setReady] = useState(false);
  const [cut, setCut] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const stopListening = useRef<() => void>(() => {});

  const replaceText = useCallback((value: string, nextKind: CheckKind | null = null) => {
    setText(value.slice(0, 4000));
    setKind(nextKind);
    setVietQr(null);
    setNote(null);
  }, []);

  const submit = useCallback(
    async (value: string, forced: CheckKind | null, via: CheckChannel) => {
      if (!value.trim()) {
        setNote("Ô này còn trống. Dán tin nhắn vào, hoặc thử một tin mẫu bên dưới.");
        input.current?.focus();
        return;
      }
      stopListening.current();
      setNote(null);
      await ask(value, { kind: forced ?? (await detectKind(value)), channel: via, ai: !readStore("no-ai") });
      window.scrollTo({ top: 0 });
    },
    [ask],
  );

  const readPhoto = useCallback(
    async (file: Blob) => {
      setNote(null);
      setVietQr(null);
      setReading({ phase: "loading", ratio: 0 });
      try {
        const qr = await readQrFromImage(file);
        const bank = qr ? parseVietQr(qr) : null;
        const result = await readImage(file, setReading);
        // Ảnh tin nhắn có kèm mã QR: kiểm cả chữ lẫn đích của mã.
        const combined = [result.text, bank ? describeQr(bank) : qr].filter(Boolean).join("\n");
        if (!combined.trim()) {
          setNote("Không thấy chữ nào trong ảnh. Bạn chụp lại rõ hơn, hoặc gõ nội dung vào ô.");
          return;
        }
        replaceText(combined, "image_text");
        setVietQr(bank);
        setNote("Đã đọc xong ảnh ngay trên máy bạn, ảnh không được gửi đi. Xem lại chữ rồi bấm Kiểm.");
      } catch (error) {
        setNote(error instanceof OcrError ? error.message : "Chưa đọc được ảnh này. Bạn thử ảnh khác hoặc gõ nội dung vào ô.");
      } finally {
        setReading(null);
      }
    },
    [replaceText],
  );

  const takeQr = useCallback(
    (raw: string) => {
      setScanning(false);
      const bank = parseVietQr(raw);
      replaceText(bank ? describeQr(bank) : raw, "qr");
      setVietQr(bank);
      if (!bank) setNote("Đã đọc mã QR. Chưa mở gì cả: bấm Kiểm để xem nội dung này có đáng ngờ không.");
    },
    [replaceText],
  );

  // Nội dung tới từ bên ngoài: phím tắt iPhone (/app#t=…) hoặc bảng chia sẻ Android (service worker cất trong máy).
  useEffect(() => {
    const takeFromHash = () => {
      const taken = window.__spTake?.();
      if (!taken?.text.trim()) return;
      const value = taken.text.slice(0, SHORTCUT_MAX);
      replaceText(value);
      setCut(value.length < taken.text.length);
      setChannel("shortcut");
      void submit(value, null, "shortcut");
    };
    const takeFromShare = async () => {
      const inbox = await caches.open("sp-inbox");
      const [shared, photo] = await Promise.all([inbox.match("/nhan/chu"), inbox.match("/nhan/anh")]);
      const [value, image] = [(await shared?.text())?.trim() ?? "", await photo?.blob()];
      await Promise.all([inbox.delete("/nhan/chu"), inbox.delete("/nhan/anh")]);
      setChannel("share");
      if (image) return readPhoto(image);
      if (!value) return;
      replaceText(value);
      await submit(value, null, "share");
    };
    // Hoãn một nhịp: chế độ StrictMode chạy effect hai lần, lần đầu bị dọn đi thì chữ vẫn còn nguyên trong __spTake.
    const timer = setTimeout(() => {
      takeFromHash();
      const query = new URLSearchParams(location.search);
      if (query.has("nhan") || query.has("mo")) history.replaceState(history.state, "", location.pathname);
      if (query.has("nhan") && "caches" in window) void takeFromShare().catch(() => setNote("Chưa nhận được nội dung chia sẻ. Bạn chép rồi dán vào ô giúp."));
      if (query.get("mo") === "anh") setNote("Bấm nút Ảnh để chọn ảnh chụp màn hình.");
    });
    window.addEventListener("hashchange", takeFromHash);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", takeFromHash);
    };
  }, [readPhoto, replaceText, submit]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- khả năng của máy và lựa chọn lưu trên máy, chỉ biết ở trình duyệt
    setVoice(canDictate());
    setNoAi(readStore("no-ai") ?? false);
    // Dán trước khi trang chạy xong mã (mạng chậm): chữ nằm trong ô nhưng React chưa biết, phải nhận lại.
    if (input.current?.value) setText(input.current.value);
    setReady(true);
    if (matchMedia("(pointer: fine)").matches) input.current?.focus(); // điện thoại: không bật bàn phím che mất nửa màn
    return () => stopListening.current();
  }, []);

  async function pasteFromClipboard() {
    try {
      const value = await navigator.clipboard.readText();
      if (value.trim()) return replaceText(value);
      setNote("Chưa có chữ nào được chép. Mở tin nhắn, giữ vào tin, chọn Sao chép, rồi quay lại đây.");
    } catch {
      setNote("Trình duyệt chưa cho dán bằng nút này. Bạn giữ vào ô rồi chọn Dán.");
    }
    input.current?.focus();
  }

  function toggleListening() {
    if (listening) return stopListening.current();
    const before = text ? `${text.trimEnd()} ` : "";
    setNote("Đang nghe. Kể lại nội dung cuộc gọi hoặc đọc tin nhắn. Lời nói do trình duyệt chuyển thành chữ, có thể qua máy chủ của Apple hoặc Google.");
    setListening(true);
    stopListening.current = dictate({
      onText: (heard) => setText((before + heard).slice(0, 4000)),
      onEnd: (error) => {
        setListening(false);
        setNote(error);
      },
    });
  }

  if (state.phase !== "idle") {
    return (
      <Answer
        state={state}
        notice={cut ? "Tin dài hơn 2.000 ký tự nên SafePause chỉ kiểm phần đầu. Muốn kiểm phần sau, bạn chép riêng phần đó rồi dán vào." : null}
        onAgain={() => {
          reset();
          replaceText("");
          setChannel("web");
          setCut(false);
        }}
        onEdit={reset}
        onRetry={() => void submit(text, kind, channel)}
      />
    );
  }

  const masked = text ? maskText(text.normalize("NFC")) : "";
  const hides = masked !== text.normalize("NFC");
  const aiOff = status === "user" && me?.consents.ai_processing === false;

  return (
    <div className="grid gap-5">
      {/* Thẻ <a> thường, như /dung: mở được từ bản lưu của service worker khi mất mạng */}
      <a href="/goi" className="sp-live-card">
        <span className="sp-disc">
          <Icon name="phone" size={28} />
        </span>
        <span className="min-w-0 flex-1">Đang nghe máy lạ</span>
        <Icon name="chevron-right" className="flex-none" />
      </a>
      <h1 className="font-serif text-sp-h2">Dán tin đáng ngờ vào đây</h1>
      <WaitingForFamily />
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(text, kind, channel);
        }}
        onPaste={(event) => {
          const image = [...event.clipboardData.files].find((file) => file.type.startsWith("image/"));
          if (!image) return;
          event.preventDefault();
          void readPhoto(image);
        }}
      >
        <div className="sp-composer">
          <label htmlFor="noi-dung-tin" className="sr-only">
            Tin nhắn, đường link, số điện thoại hoặc số tài khoản
          </label>
          <textarea
            ref={input}
            id="noi-dung-tin"
            value={text}
            maxLength={4000}
            placeholder="Tin nhắn, đường link, số điện thoại hoặc số tài khoản"
            aria-describedby="ghi-chu"
            onChange={(event) => {
              setText(event.target.value);
              setKind(null);
              setVietQr(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) void submit(text, kind, channel);
            }}
          />
          <div className="sp-tools">
            <button type="button" onClick={pasteFromClipboard}>
              <Icon name="copy" />
              Dán
            </button>
            <button type="button" onClick={() => picker.current?.click()} disabled={reading !== null}>
              <Icon name="image" />
              Ảnh
            </button>
            <button type="button" aria-pressed={scanning} onClick={() => setScanning(!scanning)}>
              <Icon name="qr" />
              Quét QR
            </button>
            {voice && (
              <button type="button" aria-pressed={listening} onClick={toggleListening}>
                <Icon name="mic" />
                {listening ? "Dừng nghe" : "Nói"}
              </button>
            )}
          </div>
        </div>
        <input
          ref={picker}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-label="Chọn ảnh chụp màn hình"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void readPhoto(file);
          }}
        />

        {scanning && <QrScanner onFound={takeQr} onClose={() => setScanning(false)} />}

        {reading && (
          <div role="status" className="flex items-center gap-4 rounded-sp bg-sp-sand p-4">
            <PauseMark state="checking" size={44} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{reading.phase === "loading" ? "Đang mở bộ đọc chữ" : "Đang đọc chữ trong ảnh"}</p>
              <progress className="mt-1.5 h-2 w-full accent-sp-deep" max={1} value={reading.ratio} aria-label="Tiến độ đọc ảnh" />
            </div>
          </div>
        )}

        {vietQr && <QrCard qr={vietQr} />}

        <p id="ghi-chu" role="status" className={note ? "flex gap-2 rounded-sp bg-sp-sand px-4 py-3 font-medium" : "sr-only"}>
          {note && <Icon name="info" className="mt-0.5 flex-none" />}
          {note}
        </p>

        <Button type="submit" variant="stop" size="lg" disabled={!ready || reading !== null} className="w-full">
          Kiểm
        </Button>

        {hides && (
          <details className="rounded-sp bg-sp-sand px-4 py-3">
            <summary className="flex items-center gap-2 font-semibold">
              <Icon name="chevron-down" className="sp-caret flex-none" />
              Các số đã được che. Xem chữ sẽ gửi đi
            </summary>
            <p className="mt-3 break-words whitespace-pre-line text-sp-mute">{masked}</p>
          </details>
        )}

        {aiOff ? (
          <p className="text-sp-sm text-sp-mute">Bạn đã tắt trợ lý AI trong Cài đặt. Tin đã che số chỉ được so với luật và dữ liệu lừa đảo.</p>
        ) : (
          <Checkbox
            checked={noAi}
            onChange={(event) => {
              setNoAi(event.target.checked);
              writeStore("no-ai", event.target.checked || null);
            }}
            label="Không dùng trợ lý AI"
            hint={noAi ? "Tin đã che số chỉ được so với luật và dữ liệu lừa đảo của SafePause." : "Nếu không chọn, tin đã che số được gửi cho trợ lý AI (Claude) đọc."}
          />
        )}
      </form>

      <nav aria-label="Hướng dẫn mở được khi mất mạng" className="grid gap-3">
        {GUIDES.map(({ href, icon, label }) => (
          <a key={href} href={href} className="sp-row-card">
            <span className="sp-disc" data-tone="tint">
              <Icon name={icon} size={24} />
            </span>
            <span className="min-w-0 flex-1">{label}</span>
            <Icon name="chevron-right" className="flex-none" />
          </a>
        ))}
      </nav>

      {!text && (
        <div className="grid gap-2.5">
          <p className="text-sp-mute">Chưa có tin nào? Thử một tin mẫu:</p>
          <div className="flex flex-wrap gap-2">
            {SAMPLES.map((sample) => (
              <Button
                key={sample.label}
                variant="line"
                size="sm"
                onClick={() => {
                  replaceText(sample.text);
                  void submit(sample.text, null, "web");
                }}
              >
                {sample.label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Chữ tả mã chuyển khoản để đưa vào máy kiểm; số tài khoản sẽ bị che và băm như mọi con số khác. */
function describeQr(qr: VietQr): string {
  return [
    `Mã QR chuyển khoản tới ${qr.bankName ?? `ngân hàng mã ${qr.bankBin}`}, số tài khoản ${qr.account}`,
    qr.amount ? `số tiền ${money.format(qr.amount)} đồng` : "",
    qr.memo ? `nội dung: ${qr.memo}` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

function QrCard({ qr }: { qr: VietQr }) {
  const rows = [
    ["Ngân hàng", qr.bankName ?? `Chưa rõ (mã ${qr.bankBin})`],
    ["Số tài khoản", `${"•".repeat(Math.max(3, qr.account.length - 3))}${qr.account.slice(-3)}`],
    ["Số tiền", qr.amount ? `${money.format(qr.amount)} đồng` : "Mã không ghi sẵn"],
    ["Nội dung", qr.memo ?? "Không có"],
  ];
  return (
    <section aria-label="Nội dung mã QR" className="rounded-sp border-[1.5px] border-sp-deep bg-sp-sheet p-4">
      <h2 className="text-sp-h4">Quét mã này là chuyển tiền tới</h2>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1">
        {rows.map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-sp-mute">{name}</dt>
            <dd className="sp-num font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {!qr.valid && <p className="mt-2 font-semibold text-sp-danger-text">Mã này bị lỗi hoặc đã bị sửa. Đừng dùng để chuyển tiền.</p>}
      <p className="mt-2 text-sp-mute">Mã QR không chứa tên người nhận. Tên thật chỉ hiện trong app ngân hàng: so lại trước khi bấm chuyển.</p>
    </section>
  );
}
