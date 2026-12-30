"use client";

import type { BankPhone } from "@/lib/sp/call-playbook";
import type { Cited, Official, Procedure } from "@/lib/sp/procedures";
import { Icon, type IconName } from "../icons";
import { useInstall } from "../pwa";
import { LineLink } from "../ui";
import { AskFamily } from "./ask-family";
import { BankCall } from "./bank-call";
import { ReadAloud } from "./read-aloud";

// "Làm thủ tục đúng kênh" (docs/research/R18 mục 8). Nội dung gói sẵn trong trang, mở được khi mất mạng; chỉ nút "Hỏi người
// thân" cần mạng, và chỉ khi được bấm. Không kết luận một cuộc gọi là thật hay giả.

/** Dữ liệu chưa ai duyệt thì phải nói ra ngay đầu trang. */
function Checked({ reviewed, checkedAt }: Pick<Procedure, "reviewed" | "checkedAt">) {
  if (reviewed) return <p>Ngày kiểm: {checkedAt}</p>;
  return (
    <p className="flex gap-3 rounded-sp bg-sp-warn-tint px-4 py-2.5 font-semibold">
      <Icon name="info" className="mt-1 flex-none" />
      <span>
        Bản thử, đội đang duyệt nội dung.
        <br />
        Ngày kiểm: {checkedAt}
      </span>
    </p>
  );
}

export function ProcedureList({ topics, ...checked }: { topics: Pick<Procedure, "id" | "short" | "icon">[] } & Pick<Procedure, "reviewed" | "checkedAt">) {
  return (
    <div className="grid gap-3 text-sp-lead">
      <h1 className="font-serif text-sp-h2">Làm thủ tục đúng kênh</h1>
      <p>Có người gọi, nhắn bảo bác làm gì? Chọn việc đó.</p>
      <Checked {...checked} />
      <ul className="border-t border-sp-line">
        {topics.map(({ id, short, icon }) => (
          <li key={id} className="border-b border-sp-line">
            <a href={`/app/thu-tuc/${id}`} className="flex min-h-16 items-center gap-4 py-2 font-semibold">
              <Icon name={icon} size={28} className="flex-none text-sp-stop" />
              <span className="min-w-0 flex-1">{short}</span>
              <Icon name="chevron-right" className="flex-none" />
            </a>
          </li>
        ))}
      </ul>
      <Golden />
    </div>
  );
}

export function ProcedureScreen({ topic, banks }: { topic: Procedure; /** Chỉ mục ngân hàng: chọn ngân hàng của mình. */ banks?: BankPhone[] }) {
  const hotline = topic.official.find(({ kind }) => kind === "hotline");
  return (
    <div className="grid gap-5 text-sp-lead">
      <div className="-mt-2 grid gap-2">
        <LineLink href="/app/thu-tuc" icon="arrow-left">
          Chọn việc khác
        </LineLink>
        <h1 className="font-serif text-sp-h2">{topic.title}</h1>
        <Checked {...topic} />
      </div>

      <section aria-labelledby="viec">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="viec" className="font-serif text-sp-h3">
            3 việc làm ngay
          </h2>
          <ReadAloud text={[`${topic.title}. Ba việc làm ngay.`, ...topic.steps].join(" ")} />
        </div>
        <ol className="grid list-decimal gap-2 pl-7 marker:font-bold marker:text-sp-stop-text">
          {topic.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <div className="grid gap-3">
        <AskFamily kind="check" message={`Có người liên hệ bảo mình làm việc này: ${topic.title}. Xem giúp mình trước khi mình làm nhé.`} />
        {banks ? (
          <BankCall label="Gọi tổng đài ngân hàng của bác" banks={banks} />
        ) : hotline ? (
          <div className="grid gap-2">
            <a className="sp-btn" data-variant="line" data-size="xl" href={dial(hotline.value)}>
              <Icon name="phone" size={26} />
              <span>Gọi {hotline.value}</span>
            </a>
            <p>{hotline.name}</p>
          </div>
        ) : (
          <p>Đội chưa kiểm được tổng đài nào còn dùng, nên không ghi số ở đây. Ai đọc cho bác số tổng đài thì khoan gọi.</p>
        )}
      </div>

      <section aria-labelledby="ho-khong">
        <h2 id="ho-khong" className="font-serif text-sp-h3">
          Lời dặn của {topic.org}
        </h2>
        <CitedList items={topic.never} icon="info" />
      </section>

      <section aria-labelledby="kenh">
        <h2 id="kenh" className="font-serif text-sp-h3">
          Kênh chính thức
        </h2>
        <ul className="mt-3 border-t border-sp-line">
          {topic.official.map((item) => (
            <li key={item.kind + item.name} className="grid gap-2 border-b border-sp-line py-4">
              <Channel item={item} />
            </li>
          ))}
        </ul>
      </section>

      <details className="-mt-5 border-b border-sp-line">
        <summary className="flex min-h-16 items-center justify-between gap-3 py-2 font-semibold">
          Kẻ gian hay nói
          <Icon name="chevron-down" className="sp-caret flex-none" />
        </summary>
        <div className="pb-4">
          <CitedList items={topic.scams} icon="flag" />
        </div>
      </details>

      <Golden />
    </div>
  );
}

const Golden = () => (
  <LineLink href="/app/gio-vang" icon="clock">
    Đã lỡ cài ứng dụng hay chuyển tiền? Mở Giờ vàng
  </LineLink>
);

const dial = (number: string) => `tel:${number.replace(/\s/g, "")}`;

function CitedList({ items, icon }: { items: Cited[]; icon: IconName }) {
  return (
    <ul className="mt-3 grid gap-4">
      {items.map((item) => (
        <li key={item.text} className="grid grid-cols-[1.75rem_1fr] gap-x-3">
          <Icon name={icon} size={26} className="mt-1 text-sp-stop" />
          <div>
            <p>{item.text}</p>
            <a className="flex min-h-16 w-fit items-center" href={item.url} target="_blank" rel="noopener noreferrer">
              <span className="sp-link">Nguồn: {item.source}</span>
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

const STORE = { ios: "App Store", android: "Google Play" } as const;

function Channel({ item }: { item: Official }) {
  const { platform } = useInstall();
  const own = item.value === "banks:*"; // "ngân hàng của mình": không có giá trị chung để in ra
  // Biết máy gì thì chỉ hiện kho của máy đó; máy tính hoặc lúc trang vừa mở thì hiện cả hai.
  const stores = (["ios", "android"] as const).filter((os) => item.stores[os] && (platform === os || (platform !== "ios" && platform !== "android")));
  return (
    <>
      <p className="font-semibold">{item.name}</p>
      {!own && item.kind === "hotline" && (
        <a className="flex min-h-16 w-fit items-center gap-3 font-semibold" href={dial(item.value)}>
          <Icon name="phone" className="flex-none" />
          <span className="underline underline-offset-4">Gọi {item.value}</span>
        </a>
      )}
      {/* Tên miền chỉ in ra để tự gõ, không làm nút mở. App có nút kho thì tên đã nằm ở dòng trên. */}
      {!own && item.kind !== "hotline" && !stores.length && <p className="[overflow-wrap:anywhere]">{item.value}</p>}
      {item.publisher && <p className="[overflow-wrap:anywhere]">Nhà phát hành: {item.publisher}</p>}
      {stores.map((os) => (
        <a key={os} className="sp-btn" data-variant="line" data-size="lg" href={item.stores[os]} target="_blank" rel="noopener noreferrer">
          <Icon name="arrow-out" size={26} />
          <span>Mở trên {STORE[os]}</span>
        </a>
      ))}
    </>
  );
}
